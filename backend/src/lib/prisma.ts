import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaPg } from "@prisma/adapter-pg";
import type pg from "pg";
import { isSupabaseHost } from "../config/databaseUrl.js";
import { env, isDatabaseConfigured } from "../config/env.js";
import { PrismaClient } from "../generated/prisma/client.js";

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

let client: PrismaClient | null = null;
let unavailable = false;

/** Falls back to the Supabase API for this run when Prisma cannot connect. */
export function disablePrisma() {
  unavailable = true;
}

export function isPrismaEnabled(): boolean {
  return isDatabaseConfigured() && !unavailable;
}

export function pgConfig(connectionString: string): pg.PoolConfig {
  const config: pg.PoolConfig = { connectionString, connectionTimeoutMillis: 30_000 };

  let url: URL;
  try {
    url = new URL(connectionString);
  } catch {
    return config;
  }

  // These are Prisma-only options that the pg driver does not use.
  for (const key of ["pgbouncer", "connection_limit", "pool_timeout", "schema"]) {
    url.searchParams.delete(key);
  }

  if (isSupabaseHost(url.hostname)) {
    // sslmode in the URL would override the ssl option below.
    url.searchParams.delete("sslmode");
    url.searchParams.delete("ssl");
    config.ssl = {
      ca: readFileSync(path.join(backendRoot, "prisma", "supabase-ca.crt"), "utf8"),
      rejectUnauthorized: true,
    };
  }

  config.connectionString = url.toString();
  return config;
}

export function getPrisma(): PrismaClient {
  if (!isDatabaseConfigured()) {
    throw new Error("DATABASE_URL is not set.");
  }

  if (!client) {
    const logError = (error: Error) => console.log("Database connection error.", error.message);
    const adapter = new PrismaPg(
      { ...pgConfig(env.databaseUrl), max: 5 },
      { onPoolError: logError, onConnectionError: logError },
    );
    client = new PrismaClient({ adapter });
  }

  return client;
}

export async function disconnectPrisma() {
  if (!client) {
    return;
  }

  await client.$disconnect();
  client = null;
}
