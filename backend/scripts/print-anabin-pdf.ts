import { writeFile } from "node:fs/promises";
import { closeAnabinBrowser, getAnabinPdf } from "../src/anabin/pdf.js";
import { loadAnabinCatalog } from "../src/anabin/store.js";

const catalog = await loadAnabinCatalog();
const degree = catalog.degrees.find((item) => /Génie Informatique/i.test(item.titleFr)) || catalog.degrees[0];
const institution =
  catalog.institutions.find((item) => /Navale/i.test(item.name)) ||
  catalog.institutions.find((item) => /Centrale Privée de Tunis/i.test(item.name));
const bac = catalog.bac.find((item) => item.code === "TUN-BV08") || catalog.bac[0];

if (!degree || !institution || !bac) {
  throw new Error("Catalog is missing a degree, institution, or bac fiche.");
}

const started = Date.now();
const degreePdf = await getAnabinPdf("degree", degree.id);
const institutionPdf = await getAnabinPdf("institution", institution.id);
const bacPdf = await getAnabinPdf("bac", bac.id);

await writeFile("data/smoke-degree.pdf", degreePdf);
await writeFile("data/smoke-institution.pdf", institutionPdf);
await writeFile("data/smoke-bac.pdf", bacPdf);

console.log(
  JSON.stringify(
    {
      ms: Date.now() - started,
      degree: { id: degree.id, bytes: degreePdf.length, magic: degreePdf.subarray(0, 5).toString() },
      institution: {
        id: institution.id,
        name: institution.name,
        bytes: institutionPdf.length,
        magic: institutionPdf.subarray(0, 5).toString(),
      },
      bac: { id: bac.id, code: bac.code, bytes: bacPdf.length, magic: bacPdf.subarray(0, 5).toString() },
    },
    null,
    2,
  ),
);

await closeAnabinBrowser();
