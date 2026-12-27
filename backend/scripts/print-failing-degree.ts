import { writeFile } from "node:fs/promises";
import { closeAnabinBrowser, getAnabinPdf } from "../src/anabin/pdf.js";

const id = "6729e73f4a3c434b0b3ba25e";
const started = Date.now();
try {
  const bytes = await getAnabinPdf("degree", id);
  await writeFile("data/failing-degree.pdf", bytes);
  console.log(JSON.stringify({ ok: true, ms: Date.now() - started, bytes: bytes.length }));
} catch (error) {
  console.error(JSON.stringify({ ok: false, ms: Date.now() - started, error: String(error) }));
  process.exitCode = 1;
} finally {
  await closeAnabinBrowser();
}
