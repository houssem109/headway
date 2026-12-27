import { writeFile } from "node:fs/promises";
import { closeAnabinBrowser, getAnabinPdf } from "../src/anabin/pdf.js";
import { loadAnabinCatalog } from "../src/anabin/store.js";

const catalog = await loadAnabinCatalog();
const degree = catalog.degrees.find((item) => item.id === "6729e73f4a3c434b0b3ba25e") || catalog.degrees[0];
const institution = catalog.institutions.find((item) => /Manar/i.test(item.name)) || catalog.institutions[0];
const bac = catalog.bac[0];

if (!degree || !institution || !bac) {
  throw new Error("Catalog is missing a degree, institution, or bac fiche.");
}

const started = Date.now();
const degreePdf = await getAnabinPdf("degree", degree.id);
const institutionPdf = await getAnabinPdf("institution", institution.id);
const bacPdf = await getAnabinPdf("bac", bac.id);

await writeFile("data/official-degree.pdf", degreePdf);
await writeFile("data/official-institution.pdf", institutionPdf);
await writeFile("data/official-bac.pdf", bacPdf);

console.log(
  JSON.stringify(
    {
      ms: Date.now() - started,
      degree: { id: degree.id, bytes: degreePdf.length, magic: degreePdf.subarray(0, 5).toString() },
      institution: { id: institution.id, name: institution.name, bytes: institutionPdf.length },
      bac: { id: bac.id, section: bac.section, bytes: bacPdf.length },
    },
    null,
    2,
  ),
);

await closeAnabinBrowser();
