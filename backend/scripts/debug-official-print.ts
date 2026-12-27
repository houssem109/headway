import { chromium } from "playwright";
import { loadAnabinCatalog } from "../src/anabin/store.js";

const catalog = await loadAnabinCatalog();
const degree = catalog.degrees.find((item) => item.id === "6729e73f4a3c434b0b3ba25e") || catalog.degrees[0];
if (!degree) throw new Error("missing degree");

const term = (degree.title.split("/")[0] || degree.title).trim().slice(0, 70);
const browser = await chromium
  .launch({ headless: true, args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"] })
  .catch(() => chromium.launch({ headless: true, channel: "chrome" }));
const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
await page.goto("https://anabin.kmk.org/db/hochschulabschluesse?land=tun", {
  waitUntil: "domcontentloaded",
  timeout: 45000,
});
await page.waitForTimeout(2000);
const search = page.locator("#tableSearchInput").locator("visible=true").first();
console.log("search visible", await search.count(), "term", term);
await search.waitFor({ timeout: 20000 });
await search.fill(term);
await page.locator("#tableSearchButton").locator("visible=true").first().click();
await page.waitForTimeout(4000);
const rows = await page.locator("tr.pointer").evaluateAll((nodes) =>
  nodes.slice(0, 6).map((node) => (node.textContent || "").replace(/\s+/g, " ").trim().slice(0, 160)),
);
const body = await page.locator("body").innerText();
console.log(JSON.stringify({ results: (body.match(/Ergebnisse\s+\d+/) || [])[0] || "", rows }, null, 2));
await page.screenshot({ path: "data/debug-capture-search.png", fullPage: true });
await browser.close();
