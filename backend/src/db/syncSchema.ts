import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import type pg from "pg";

const run = promisify(execFile);
export const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

/**
 * Asks Prisma for the SQL that builds prisma/schema.prisma from scratch.
 * `prisma db push` is avoided because it rejects the link from profiles to
 * Supabase's auth.users and may drop tables it does not know about.
 */
async function generateSchemaSql(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "headaway-schema-"));
  const output = path.join(dir, "schema.sql");
  try {
    await run(
      process.execPath,
      [
        path.join(backendRoot, "node_modules", "prisma", "build", "index.js"),
        "migrate",
        "diff",
        "--from-empty",
        "--to-schema",
        "prisma/schema.prisma",
        "--script",
        "--output",
        output,
      ],
      { cwd: backendRoot, timeout: 120_000, env: { ...process.env, CHECKPOINT_DISABLE: "1" } },
    );
    return (await readFile(output, "utf8")).replace(/\r\n/g, "\n");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export type SchemaBlock = { kind: string; sql: string };

export function parseSchemaSql(script: string): SchemaBlock[] {
  return script
    .replace(/\r\n/g, "\n")
    .split(/^-- /m)
    .map((block) => {
      const newline = block.indexOf("\n");
      return newline < 0
        ? { kind: "", sql: "" }
        : { kind: block.slice(0, newline).trim(), sql: block.slice(newline + 1).trim() };
    })
    .filter((block) => block.kind && block.sql);
}

export function parseCreateTable(sql: string) {
  const match = /^CREATE TABLE "([^"]+)" \(\n([\s\S]*)\n\);?$/.exec(sql);
  if (!match?.[1] || !match[2]) {
    return null;
  }

  const columns = match[2]
    .split("\n")
    .map((line) => line.trim().replace(/,$/, ""))
    .flatMap((line) => {
      const name = /^"([^"]+)" /.exec(line)?.[1];
      return name ? [{ name, definition: line }] : [];
    });

  return { table: match[1], columns };
}

function quote(name: string) {
  return `"${name.replace(/"/g, '""')}"`;
}

async function tryStatement(client: pg.Client, sql: string, label: string) {
  await client.query("savepoint schema_step");
  try {
    await client.query(sql);
    await client.query("release savepoint schema_step");
    console.log(`Database schema: ${label}.`);
  } catch (error) {
    await client.query("rollback to savepoint schema_step");
    console.log(
      `Database schema: could not apply "${label}". ${error instanceof Error ? error.message : ""}`,
    );
  }
}

async function columnsOf(client: pg.Client, table: string): Promise<Set<string>> {
  const { rows } = await client.query<{ column_name: string }>(
    `select column_name from information_schema.columns where table_schema = 'public' and table_name = $1`,
    [table],
  );
  return new Set(rows.map((row) => row.column_name));
}

async function relationExists(client: pg.Client, name: string) {
  const { rows } = await client.query<{ found: boolean }>(
    "select to_regclass($1) is not null as found",
    [`public.${quote(name)}`],
  );
  return Boolean(rows[0]?.found);
}

async function foreignKeyExists(client: pg.Client, table: string, columns: string[]) {
  const { rows } = await client.query(
    `select 1 from pg_constraint c
     where c.contype = 'f' and c.conrelid = to_regclass($1)
       and (select array_agg(a.attname::text order by a.attname) from pg_attribute a
            where a.attrelid = c.conrelid and a.attnum = any (c.conkey)) = $2::text[]`,
    [`public.${quote(table)}`, [...columns].sort()],
  );
  return rows.length > 0;
}

/** Creates missing tables, columns, indexes and relations. Never drops anything. */
export async function syncSchema(client: pg.Client) {
  const blocks = parseSchemaSql(await generateSchemaSql());
  const tables: string[] = [];

  await client.query("begin");
  try {
    // Only one backend instance changes the schema at a time.
    await client.query("select pg_advisory_xact_lock(482716305)");
    await client.query("set local search_path = public, extensions");

    for (const { kind, sql } of blocks) {
      if (kind === "CreateSchema") {
        continue;
      }

      if (kind === "CreateEnum") {
        const name = /^CREATE TYPE "([^"]+)"/.exec(sql)?.[1];
        if (name) {
          const { rows } = await client.query("select to_regtype($1) as found", [`public.${quote(name)}`]);
          if (!rows[0]?.found) {
            await client.query(sql);
          }
        }
        continue;
      }

      if (kind === "CreateTable") {
        const parsed = parseCreateTable(sql);
        if (!parsed) {
          throw new Error("Unexpected CREATE TABLE statement from Prisma.");
        }
        tables.push(parsed.table);

        if (!(await relationExists(client, parsed.table))) {
          await client.query(sql);
          console.log(`Database schema: created table ${parsed.table}.`);
          continue;
        }

        const existing = await columnsOf(client, parsed.table);
        for (const column of parsed.columns) {
          if (!existing.has(column.name)) {
            await tryStatement(
              client,
              `alter table public.${quote(parsed.table)} add column ${column.definition}`,
              `added column ${parsed.table}.${column.name}`,
            );
          }
        }
        continue;
      }

      if (kind === "CreateIndex") {
        const name = /^CREATE (?:UNIQUE )?INDEX "([^"]+)"/.exec(sql)?.[1];
        if (name && !(await relationExists(client, name))) {
          await tryStatement(client, sql, `created index ${name}`);
        }
        continue;
      }

      if (kind === "AddForeignKey") {
        const match = /^ALTER TABLE "([^"]+)" ADD CONSTRAINT "([^"]+)" FOREIGN KEY \(([^)]+)\)/.exec(sql);
        if (match?.[1] && match[3]) {
          const columns = match[3].split(",").map((column) => column.trim().replace(/"/g, ""));
          if (!(await foreignKeyExists(client, match[1], columns))) {
            await tryStatement(client, sql, `added relation ${match[2]}`);
          }
        }
        continue;
      }

      console.log(`Database schema: skipped unsupported step "${kind}".`);
    }

    // Lock new tables before they become visible through the Supabase API.
    const roles = await client.query("select 1 from pg_roles where rolname = 'service_role'");
    for (const table of tables) {
      await client.query(`alter table public.${quote(table)} enable row level security`);
      if (roles.rowCount) {
        await client.query(`grant all on table public.${quote(table)} to service_role`);
      }
    }

    await client.query("commit");
  } catch (error) {
    await client.query("rollback").catch(() => undefined);
    throw error;
  }
}
