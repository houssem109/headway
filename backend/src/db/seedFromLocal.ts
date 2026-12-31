import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getPrisma } from "../lib/prisma.js";
import { readCatalog, type FormCatalog } from "../utils/forms.js";
import type { AnabinCatalog } from "../anabin/types.js";

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

function isAnabinCatalog(value: unknown): value is AnabinCatalog {
  if (!value || typeof value !== "object") {
    return false;
  }

  const catalog = value as AnabinCatalog;
  return Array.isArray(catalog.degrees) && Array.isArray(catalog.institutions) && Array.isArray(catalog.bac);
}

async function readJson(fileName: string): Promise<unknown | null> {
  try {
    const raw = await readFile(path.join(backendRoot, "data", fileName), "utf8");
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

async function seedAnabinCatalog() {
  const prisma = getPrisma();
  const existing = await prisma.anabinCatalog.findUnique({ where: { id: "tunisia" } });
  if (existing) {
    return;
  }

  const parsed = await readJson("anabin-catalog.json");
  if (!isAnabinCatalog(parsed)) {
    return;
  }

  await prisma.anabinCatalog.create({
    data: {
      id: "tunisia",
      catalog: parsed,
    },
  });
  console.log("Copied the local Anabin cache into the database.");
}

async function seedFormCatalog() {
  const prisma = getPrisma();
  const existing = await prisma.formCatalog.findUnique({ where: { id: "default" } });
  if (existing) {
    return;
  }

  const parsed = await readJson("form-catalog.json");
  const catalog = parsed ? readCatalog(parsed) : null;
  if (!catalog) {
    return;
  }

  await prisma.formCatalog.create({
    data: {
      id: "default",
      catalog,
    },
  });
  console.log("Copied the local form catalog into the database.");
}

async function seedPendingRegistrations() {
  const parsed = await readJson("pending-registrations.json");
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return;
  }

  const prisma = getPrisma();
  const now = Date.now();
  let copied = 0;

  for (const [email, value] of Object.entries(parsed as Record<string, unknown>)) {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      continue;
    }

    const record = value as Record<string, unknown>;
    if (
      typeof record.passwordEnc !== "string" ||
      typeof record.codeHash !== "string" ||
      typeof record.expiresAt !== "number" ||
      record.expiresAt <= now ||
      (record.mode !== "register" && record.mode !== "confirm")
    ) {
      continue;
    }

    await prisma.pendingRegistration.upsert({
      where: { email },
      create: {
        email,
        passwordEnc: record.passwordEnc,
        codeHash: record.codeHash,
        expiresAt: BigInt(record.expiresAt),
        attempts: typeof record.attempts === "number" ? record.attempts : 0,
        lastSentAt: typeof record.lastSentAt === "number" ? BigInt(record.lastSentAt) : 0n,
        mode: record.mode,
        userId: typeof record.userId === "string" ? record.userId : "",
      },
      update: {},
    });
    copied += 1;
  }

  if (copied > 0) {
    console.log(`Copied ${copied} pending registration(s) into the database.`);
  }
}

export async function seedDatabaseFromLocalFiles() {
  await seedAnabinCatalog();
  await seedFormCatalog();
  await seedPendingRegistrations();
}

export async function readLocalAnabinCatalog(): Promise<AnabinCatalog | null> {
  const parsed = await readJson("anabin-catalog.json");
  return isAnabinCatalog(parsed) ? parsed : null;
}

export async function readLocalFormCatalog(): Promise<FormCatalog | null> {
  const parsed = await readJson("form-catalog.json");
  return parsed ? readCatalog(parsed) : null;
}
