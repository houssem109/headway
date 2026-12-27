import { chromium } from "playwright";

const term = "Al-ustadhiyya fi-t-tarbiya al-badaniyya";

async function launch() {
  try {
    return await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  } catch {
    try {
      return await chromium.launch({ headless: true, channel: "chrome", args: ["--no-sandbox"] });
    } catch {
      return await chromium.launch({ headless: true, channel: "msedge", args: ["--no-sandbox"] });
    }
  }
}

const browser = await launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
await page.goto("https://anabin.kmk.org/db/hochschulabschluesse?land=tun", {
  waitUntil: "domcontentloaded",
  timeout: 45000,
});
await page.waitForTimeout(2500);
await page.screenshot({ path: "data/debug-search-1-open.png", fullPage: true });

const searchCount = await page.locator("#tableSearchInput").count();
const visibleSearch = await page.locator("#tableSearchInput").locator("visible=true").count();
const tunisia = await page.locator("body").innerText();
console.log(
  JSON.stringify(
    {
      url: page.url(),
      searchCount,
      visibleSearch,
      hasTunesien: /Tunesien/i.test(tunisia),
      rowCount: await page.locator("tr.pointer").count(),
    },
    null,
    2,
  ),
);

const search = page.locator("#tableSearchInput").locator("visible=true").first();
if (await search.count()) {
  await search.fill(term);
  const submit = page.locator("#tableSearchButton").locator("visible=true").first();
  if (await submit.count()) {
    await submit.click();
  } else {
    await search.press("Enter");
  }
  await page.waitForTimeout(4000);
}

await page.screenshot({ path: "data/debug-search-2-after.png", fullPage: true });
const rows = await page.locator("tr.pointer").allInnerTexts();
console.log(
  JSON.stringify(
    {
      url: page.url(),
      input: await page.locator("#tableSearchInput").locator("visible=true").first().inputValue().catch(() => ""),
      rowCount: rows.length,
      rows: rows.slice(0, 8),
    },
    null,
    2,
  ),
);

await browser.close();
