import { parseArgs } from "node:util";
import { createPrismaStore } from "../src/catalog/prismaStore.js";
import { DEFAULT_LOGOS, DEFAULT_WORKBOOK, loadSeed, runSeed } from "../src/catalog/seed.js";
import { ensureDatabase } from "../src/db/ensureDatabase.js";
import { disconnectPrisma, getPrisma } from "../src/lib/prisma.js";

const { values } = parseArgs({
  options: {
    force: { type: "boolean", default: false },
    file: { type: "string", default: DEFAULT_WORKBOOK },
    logos: { type: "string", default: DEFAULT_LOGOS },
  },
});

try {
  const data = await loadSeed(values.file, values.logos);
  if (!(await ensureDatabase())) {
    throw new Error("Set a working DATABASE_URL before running the import.");
  }

  const { imported, counts } = await runSeed(createPrismaStore(getPrisma()), data, { force: values.force });
  console.log(
    imported
      ? "Import finished."
      : "The catalogue already has data, so nothing was changed. Run again with --force to overwrite matching rows.",
  );
  console.log(`Universities: ${counts.universities} (${counts.logos} with a logo)`);
  console.log(`Programmes: ${counts.programs} (${counts.bachelor} Bachelor, ${counts.master} Master)`);
  console.log(`Tests: ${counts.tests}`);
  console.log(`Custom fields: ${counts.fields}`);
} catch (error) {
  console.error("Import failed.", error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await disconnectPrisma();
}
