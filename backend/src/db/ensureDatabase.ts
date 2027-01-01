import { readFile } from "node:fs/promises";
import path from "node:path";
import pg from "pg";
import { hasPasswordPlaceholder } from "../config/databaseUrl.js";
import { env, isDatabaseConfigured } from "../config/env.js";
import { disablePrisma, disconnectPrisma, getPrisma, pgConfig } from "../lib/prisma.js";
import { seedDatabaseFromLocalFiles } from "./seedFromLocal.js";
import { backendRoot, syncSchema } from "./syncSchema.js";

function describe(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return message.replace(/(postgres(?:ql)?:\/\/[^:/\s]+:)[^@\s]*@/gi, "$1***@");
}

async function applySchema() {
  const sql = await readFile(path.join(backendRoot, "prisma", "ensure.sql"), "utf8");
  const client = new pg.Client(pgConfig(env.directUrl));
  client.on("error", (error) => console.log("Database connection error.", error.message));

  await client.connect();
  try {
    try {
      await syncSchema(client);
    } catch (error) {
      console.log("Prisma could not sync the database schema.", describe(error));
    }
    try {
      await client.query(sql);
    } catch (error) {
      console.log("Could not apply the database triggers and policies.", describe(error));
    }
  } finally {
    await client.end().catch(() => undefined);
  }
}

async function migrateCatalogFiles() {
  const prisma = getPrisma();
  const leftovers = await prisma.formCatalog.findMany({
    where: { id: { startsWith: "student-file:" } },
  });

  for (const row of leftovers) {
    const value = row.catalog;
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      continue;
    }

    const file = value as Record<string, unknown>;
    if (
      typeof file.id !== "string" ||
      typeof file.studentId !== "string" ||
      typeof file.formId !== "string" ||
      typeof file.fieldKey !== "string" ||
      typeof file.fileName !== "string" ||
      typeof file.mimeType !== "string" ||
      typeof file.size !== "number" ||
      typeof file.contentBase64 !== "string"
    ) {
      continue;
    }

    const existing = await prisma.studentFile.findUnique({ where: { id: file.id } });
    if (!existing) {
      const profile = await prisma.profile.findUnique({ where: { id: file.studentId } });
      if (!profile) {
        continue;
      }

      await prisma.studentFile.create({
        data: {
          id: file.id,
          studentId: file.studentId,
          formId: file.formId,
          fieldKey: file.fieldKey,
          fileName: file.fileName,
          mimeType: file.mimeType,
          sizeBytes: file.size,
          contentBase64: file.contentBase64,
        },
      });
    }

    await prisma.formCatalog.delete({ where: { id: row.id } });
  }
}

export async function ensureDatabase(): Promise<boolean> {
  if (!isDatabaseConfigured()) {
    console.log(
      hasPasswordPlaceholder(process.env.DATABASE_URL) || hasPasswordPlaceholder(process.env.DIRECT_URL)
        ? "DATABASE_URL still contains [YOUR-PASSWORD]. Replace it with your Supabase database password and restart."
        : "DATABASE_URL is missing. Add the Supabase Postgres connection string so Prisma can create and update tables.",
    );
    return false;
  }

  let lastError: unknown;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      await applySchema();
      const prisma = getPrisma();
      await Promise.all([
        prisma.anabinCatalog.findFirst({ select: { id: true } }),
        prisma.formCatalog.findFirst({ select: { id: true } }),
        prisma.studentFile.findFirst({ select: { id: true } }),
        prisma.pendingRegistration.findFirst({ select: { email: true } }),
        prisma.procedureStep.findFirst({ select: { id: true } }),
        prisma.clientReview.findFirst({ select: { id: true } }),
      ]);
      lastError = null;
      break;
    } catch (error) {
      lastError = error;
      await disconnectPrisma().catch(() => undefined);
      if (attempt < 3) {
        console.log(`Prisma connection attempt ${attempt} failed. Retrying.`, describe(error));
        await new Promise((resolve) => setTimeout(resolve, 1500));
      }
    }
  }

  if (lastError) {
    disablePrisma();
    await disconnectPrisma().catch(() => undefined);
    console.log(
      "Prisma could not connect. Check the password in DATABASE_URL. Using the Supabase API for now.",
      describe(lastError),
    );
    return false;
  }

  try {
    await seedDatabaseFromLocalFiles();
    await migrateCatalogFiles();
    const { createParcoursService } = await import("../parcours/service.js");
    const { createPrismaStore } = await import("../parcours/prismaStore.js");
    const parcours = createParcoursService(createPrismaStore(getPrisma()));
    await parcours.seedIfEmpty();
    await parcours.ensureProfileStep();
    await parcours.alignProfileAndFinancing();
    await parcours.ensureRoadmapSteps();
    await parcours.ensureStepSlugs();
  } catch (error) {
    console.log("Could not copy older data into the database.", describe(error));
  }

  console.log("Prisma is connected and the database schema is ready.");
  return true;
}
