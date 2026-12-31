import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { normalizeDatabaseUrl, resolveDatabaseUrls } from "../config/databaseUrl.js";
import { parseCreateTable, parseSchemaSql } from "./syncSchema.js";

const host = "aws-0-eu-west-1.pooler.supabase.com";

describe("database URL", () => {
  it("ignores the Supabase password placeholder", () => {
    assert.equal(normalizeDatabaseUrl(`postgresql://postgres.ref:[YOUR-PASSWORD]@${host}:6543/postgres`), "");
  });

  it("encodes special characters in the password", () => {
    const url = new URL(normalizeDatabaseUrl(`postgresql://postgres.ref:p@ss#1/x@${host}:5432/postgres`));
    assert.equal(decodeURIComponent(url.password), "p@ss#1/x");
    assert.equal(url.hostname, host);
  });

  it("derives the session connection from the pooled one", () => {
    const urls = resolveDatabaseUrls({
      DATABASE_URL: `postgresql://postgres.ref:secret@${host}:6543/postgres?pgbouncer=true`,
    });
    assert.equal(urls.directUrl, `postgresql://postgres.ref:secret@${host}:5432/postgres`);
  });
});

describe("schema sync", () => {
  it("reads tables and columns from Prisma SQL", () => {
    const [block] = parseSchemaSql(
      '-- CreateTable\r\nCREATE TABLE "t" (\r\n    "id" TEXT NOT NULL,\r\n    "n" INTEGER NOT NULL DEFAULT 0,\r\n\r\n    CONSTRAINT "t_pkey" PRIMARY KEY ("id")\r\n);\r\n',
    );
    assert.equal(block?.kind, "CreateTable");
    assert.deepEqual(parseCreateTable(block?.sql ?? ""), {
      table: "t",
      columns: [
        { name: "id", definition: '"id" TEXT NOT NULL' },
        { name: "n", definition: '"n" INTEGER NOT NULL DEFAULT 0' },
      ],
    });
  });
});
