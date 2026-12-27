import type { Browser, Page } from "playwright";
import { fetchAnabinDetail } from "./client.js";
import {
  formatPrintStamp,
  OFFICIAL_PRINT_MARGINS,
  OFFICIAL_PRINT_URLS,
  officialPrintFooterTemplate,
  officialPrintHeaderTemplate,
  renderOfficialPrintHtml,
  type OfficialPrintDocument,
  type PrintBlock,
  type PrintSummaryLine,
  type PrintTable,
} from "./printLayout.js";
import { loadAnabinCatalog } from "./store.js";
import type { AnabinRecordType } from "./types.js";
import { ANABIN_SOURCES } from "./types.js";

const PRINT_TIMEOUT_MS = 45_000;

const OFFICIAL_PAGES: Record<AnabinRecordType, string> = {
  degree: ANABIN_SOURCES.degrees,
  institution: ANABIN_SOURCES.institutions,
  bac: ANABIN_SOURCES.bac,
};

function officialRowSelector(type: AnabinRecordType) {
  return type === "bac" ? "tr.childCertificate" : "tr.pointer";
}

function officialSearchTerm(term: string) {
  const compact = term.replace(/\s+/g, " ").trim();
  const first = compact.split("/")[0]?.trim() || compact;
  return first.slice(0, 70);
}

function officialPrintUrl(type: AnabinRecordType, page?: Page) {
  if (page) {
    try {
      const url = new URL(page.url());
      if (url.pathname.startsWith("/db/")) {
        return `${url.origin}${url.pathname}`;
      }
    } catch {
      // Fall through to the canonical Anabin database URL.
    }
  }
  return OFFICIAL_PRINT_URLS[type];
}

async function ficheSearchTerms(type: AnabinRecordType, id: string) {
  const catalog = await loadAnabinCatalog();
  const terms: string[] = [];

  if (type === "degree") {
    const degree = catalog.degrees.find((item) => item.id === id);
    terms.push(degree?.title || "", degree?.titleFr || "", degree?.fieldOfStudy || "");
  } else if (type === "institution") {
    const institution = catalog.institutions.find((item) => item.id === id);
    terms.push(institution?.name || "", institution?.acronym || "");
  } else {
    const bac = catalog.bac.find((item) => item.id === id);
    terms.push(bac?.sectionRaw || "", bac?.section || "");
  }

  if (!terms.some(Boolean)) {
    const detail = await fetchAnabinDetail(type, id);
    terms.push(typeof detail.nameShort === "string" ? detail.nameShort : "");
  }

  return [...new Set(terms.map(officialSearchTerm).filter(Boolean))];
}

async function dismissCookies(page: Page) {
  const buttons = [
    page.getByRole("button", { name: /alle akzeptieren|zustimmen|accept all|einverstanden/i }),
    page.locator("#cookie-consent button, .cc__btn, .cc-accept"),
  ];

  for (const button of buttons) {
    const first = button.first();
    if (await first.isVisible().catch(() => false)) {
      await first.click().catch(() => undefined);
      return;
    }
  }
}

async function submitOfficialSearch(page: Page, term: string) {
  const search = page.locator("#tableSearchInput").locator("visible=true").first();
  await search.waitFor({ timeout: PRINT_TIMEOUT_MS });
  await search.fill(term);
  const submit = page.locator("#tableSearchButton").locator("visible=true").first();
  if (await submit.count()) {
    await submit.click();
  } else {
    await search.press("Enter");
  }
  await page.waitForLoadState("networkidle").catch(() => undefined);
  const visibleSearch = page.locator("#tableSearchInput").locator("visible=true").first();
  if ((await visibleSearch.inputValue().catch(() => "")) !== term) {
    await visibleSearch.fill(term);
    const again = page.locator("#tableSearchButton").locator("visible=true").first();
    if (await again.count()) {
      await again.click();
    }
    await page.waitForLoadState("networkidle").catch(() => undefined);
  }
}

async function searchHasNeedle(page: Page, type: AnabinRecordType, term: string) {
  const needle = term.slice(0, 24).toLowerCase();
  const rows = page.locator(officialRowSelector(type));
  const count = await rows.count();
  for (let index = 0; index < count; index += 1) {
    const text = ((await rows.nth(index).innerText()) || "").toLowerCase();
    if (!needle || text.includes(needle)) {
      return true;
    }
  }
  return false;
}

async function searchOfficialList(page: Page, type: AnabinRecordType, terms: string[]) {
  const rows = officialRowSelector(type);
  await page.waitForSelector(rows, { timeout: PRINT_TIMEOUT_MS });

  if (type !== "bac") {
    for (const term of terms) {
      await submitOfficialSearch(page, term);
      const found = await page
        .waitForFunction(
          ({ needle, selector }) => {
            const foundRows = [...document.querySelectorAll(selector)];
            return foundRows.some((row) => (row.textContent || "").toLowerCase().includes(needle));
          },
          { needle: term.slice(0, 24).toLowerCase(), selector: rows },
          { timeout: 12_000 },
        )
        .then(() => true)
        .catch(() => false);
      if (found || (await searchHasNeedle(page, type, term))) {
        return term;
      }
    }
  }

  await page.waitForSelector(rows, { timeout: PRINT_TIMEOUT_MS });
  return terms[0] || "";
}

async function waitForOfficialModalContent(page: Page, id: string) {
  await page.waitForFunction(
    (ficheId) => {
      const modal = document.getElementById(ficheId) || document.querySelector(`[id^="${ficheId}"]`);
      const description = modal?.querySelector("#modal-description");
      const text = (description?.textContent || "").replace(/\s+/g, " ").trim();
      return text.length > 40 && Boolean(description?.querySelector("table, .p-accordion__group"));
    },
    id,
    { timeout: PRINT_TIMEOUT_MS },
  );
}

async function closeOfficialModal(page: Page) {
  const close = page.locator("#removeModalButton");
  if (await close.count()) {
    await close.click({ force: true }).catch(() => undefined);
    await page.locator("#modalDrawer .p-modal").waitFor({ state: "hidden", timeout: 3_000 }).catch(() => undefined);
  }
}

async function openOfficialModal(page: Page, type: AnabinRecordType, id: string, term: string) {
  const rows = page.locator(officialRowSelector(type));
  const count = await rows.count();
  const needle = term.slice(0, 24).toLowerCase();

  const tryRow = async (index: number) => {
    await closeOfficialModal(page);
    const row = rows.nth(index);
    const link = row.locator("a[role='button'], a, button").first();
    if (await link.count()) {
      await link.evaluate((node: HTMLElement) => node.click());
    } else {
      await row.evaluate((node: HTMLElement) => node.click());
    }
    return page
      .waitForSelector(`[id="${id}"], [id^="${id}"]`, { timeout: 8_000 })
      .then(() => true)
      .catch(() => false);
  };

  for (let index = 0; index < count; index += 1) {
    const text = ((await rows.nth(index).innerText()) || "").toLowerCase();
    if (needle && count > 1 && !text.includes(needle)) {
      continue;
    }
    if (await tryRow(index)) {
      return;
    }
  }

  for (let index = 0; index < count; index += 1) {
    if (await tryRow(index)) {
      return;
    }
  }

  throw new Error(`The official Anabin fiche ${id} did not open.`);
}

function parseSummaryLine(raw: string): PrintSummaryLine | null {
  const text = raw.replace(/\s+/g, " ").trim();
  const match = text.match(/^([^:]+):\s*(.*)$/);
  if (!match?.[1]) {
    return null;
  }
  return { label: match[1].trim(), value: (match[2] || "").trim() };
}

type ExtractedCell = { text: string; tag: string };

function parseTable(rows: ExtractedCell[][]): PrintTable | null {
  const cleaned = rows
    .map((row) =>
      row.map((cell) => ({
        text: cell.text.replace(/\s+/g, " ").trim(),
        tag: cell.tag.toLowerCase(),
      })),
    )
    .filter((row) => row.some((cell) => cell.text));
  if (!cleaned.length) {
    return null;
  }

  const kv = cleaned.every((row) => {
    const first = row[0];
    const rest = row.slice(1);
    return row.length === 2 && first?.tag === "th" && rest.every((cell) => cell.tag === "td");
  });

  if (kv) {
    return {
      kind: "kv",
      headers: [],
      rows: cleaned.map((row) => [row[0]?.text || "", row[1]?.text || ""]),
    };
  }

  const first = cleaned[0] || [];
  const headerRow = first.length > 0 && first.every((cell) => cell.tag === "th");
  if (headerRow) {
    return {
      kind: "grid",
      headers: first.map((cell) => cell.text),
      rows: cleaned.slice(1).map((row) => row.map((cell) => cell.text)),
    };
  }

  return {
    kind: "grid",
    headers: [],
    rows: cleaned.map((row) => row.map((cell) => cell.text)),
  };
}

async function extractOfficialPrintDocument(
  page: Page,
  type: AnabinRecordType,
  id: string,
): Promise<OfficialPrintDocument> {
  const snapshot = (await page.evaluate(`((ficheId) => {
    const readText = function(node) {
      if (!node) return "";
      const clone = node.cloneNode(true);
      clone.innerHTML = clone.innerHTML.replace(/<br\\s*\\/?>/gi, "\\n");
      for (const icon of [...clone.querySelectorAll("i, svg, script, style")]) icon.remove();
      for (const table of [...clone.querySelectorAll("table")]) table.remove();
      for (const block of [...clone.querySelectorAll("p, div, li, small")]) {
        if (block.nextSibling) block.after("\\n");
      }
      return (clone.textContent || "")
        .replace(/\\u00a0/g, " ")
        .split(/\\n+/)
        .map(function(line) { return line.replace(/[ \\t]+/g, " ").trim(); })
        .filter(Boolean)
        .join("\\n");
    };

    const modal =
      document.getElementById(ficheId) ||
      document.querySelector('[id^="' + ficheId + '"]') ||
      document.querySelector("#modalDrawer .p-modal, .p-modal");

    const info = [];
    const infoRoot = modal ? modal.querySelector(".info-bar") : null;
    if (infoRoot) {
      for (const row of [...infoRoot.querySelectorAll(".row")]) {
        const header = row.querySelector(".model-header-list, b");
        const valueNode = row.querySelector("p");
        if (header && valueNode && header !== valueNode && !valueNode.contains(header)) {
          info.push({
            label: readText(header).replace(/:$/, ""),
            value: readText(valueNode),
          });
          continue;
        }
        const paragraph = row.querySelector("p");
        const raw = readText(paragraph || row);
        const splitAt = raw.indexOf(":");
        if (splitAt > 0) {
          info.push({ label: raw.slice(0, splitAt).trim(), value: raw.slice(splitAt + 1).trim() });
        }
      }
    }

    const parseTable = function(table) {
      const rows = [];
      const nested = [];
      for (const row of [...table.rows]) {
        if (row.closest("table") !== table) continue;
        const nestedInRow = [...row.querySelectorAll("table")].filter(function(inner) {
          return inner.parentElement && inner.parentElement.closest("table") === table;
        });
        const cells = [];
        for (const cell of [...row.cells]) {
          cells.push({ text: readText(cell), tag: cell.tagName });
        }
        if (cells.some(function(cell) { return cell.text; })) rows.push(cells);
        for (const inner of nestedInRow) nested.push(inner);
      }
      return { rows: rows, nested: nested };
    };

    const description = modal ? modal.querySelector("#modal-description") : null;
    const groups = [...(description ? description.querySelectorAll(".p-accordion__group") : [])];
    const sections = [];

    for (const group of groups) {
      const title = readText(group.querySelector("h2"));
      const panel = group.querySelector(".p-accordion__panel") || group;
      const blocks = [];
      const stack = [...panel.children];

      while (stack.length) {
        const child = stack.shift();
        if (!child) continue;
        const tag = child.tagName;
        if (tag === "TABLE") {
          const parsed = parseTable(child);
          if (parsed.rows.length === 1 && parsed.rows[0].length === 1 && parsed.rows[0][0].text) {
            blocks.push({ type: "heading", text: parsed.rows[0][0].text });
          } else if (parsed.rows.length) {
            blocks.push({ type: "table", rows: parsed.rows });
          }
          for (const inner of parsed.nested) {
            const nestedParsed = parseTable(inner);
            if (nestedParsed.rows.length) blocks.push({ type: "table", rows: nestedParsed.rows });
          }
          continue;
        }
        if (/^H[3-6]$/.test(tag) || tag === "CAPTION" || tag === "LEGEND") {
          const heading = readText(child);
          if (heading && heading !== title) blocks.push({ type: "heading", text: heading });
          continue;
        }
        stack.unshift(...child.children);
      }

      if (!blocks.length) {
        const leftover = readText(panel).replace(title, "").trim();
        if (leftover) blocks.push({ type: "text", text: leftover });
      }

      sections.push({ title: title, blocks: blocks });
    }

    return { info: info, sections: sections };
  })(${JSON.stringify(id)})`)) as {
    info: Array<{ label: string; value: string } | string>;
    sections: Array<{
      title: string;
      blocks: Array<{
        type: "heading" | "table" | "text";
        text?: string;
        rows?: ExtractedCell[][];
      }>;
    }>;
  };

  const summary = snapshot.info
    .map((line) => (typeof line === "string" ? parseSummaryLine(line) : line.label ? line : null))
    .filter((line): line is PrintSummaryLine => Boolean(line?.label));
  const sections = snapshot.sections
    .filter((section) => section.title)
    .map((section) => {
      const blocks: PrintBlock[] = [];
      for (const block of section.blocks) {
        if (block.type === "heading" && block.text) {
          blocks.push({ type: "heading", text: block.text });
        } else if (block.type === "text" && block.text) {
          blocks.push({ type: "text", text: block.text });
        } else if (block.type === "table" && block.rows) {
          let rows = block.rows;
          while (rows.length > 1 && (rows[0]?.length || 0) === 1 && (rows[1]?.length || 0) > 1) {
            const heading = rows[0]?.[0]?.text?.trim();
            if (heading) {
              blocks.push({ type: "heading", text: heading });
            }
            rows = rows.slice(1);
          }
          const table = parseTable(rows);
          if (table) {
            blocks.push({ type: "table", table });
          }
        }
      }
      return { title: section.title, blocks };
    })
    .filter((section) => section.blocks.length);

  if (!summary.length || !sections.length) {
    throw new Error("The official Anabin print view was empty.");
  }

  return {
    officialUrl: officialPrintUrl(type, page),
    summary,
    sections,
  };
}

async function printLayoutPdf(printer: Page, doc: OfficialPrintDocument) {
  const html = renderOfficialPrintHtml(doc);
  await printer.setContent(html, { waitUntil: "load", timeout: PRINT_TIMEOUT_MS });
  await printer.emulateMedia({ media: "print" });
  const bytes = await printer.pdf({
    format: "A4",
    printBackground: true,
    displayHeaderFooter: true,
    headerTemplate: officialPrintHeaderTemplate(formatPrintStamp(), doc.officialUrl),
    footerTemplate: officialPrintFooterTemplate(),
    margin: OFFICIAL_PRINT_MARGINS,
  });
  return Buffer.from(bytes);
}

export async function captureOfficialAnabinPrint(
  browser: Browser,
  type: AnabinRecordType,
  id: string,
): Promise<Buffer> {
  const terms = await ficheSearchTerms(type, id);
  const page = await browser.newPage();
  let printer: Page | null = null;

  try {
    page.setDefaultTimeout(PRINT_TIMEOUT_MS);
    await page.goto(OFFICIAL_PAGES[type], { waitUntil: "domcontentloaded", timeout: PRINT_TIMEOUT_MS });
    await dismissCookies(page);
    const term = await searchOfficialList(page, type, terms);
    await openOfficialModal(page, type, id, term);
    await waitForOfficialModalContent(page, id);
    const doc = await extractOfficialPrintDocument(page, type, id);
    printer = await browser.newPage();
    printer.setDefaultTimeout(PRINT_TIMEOUT_MS);
    return await printLayoutPdf(printer, doc);
  } finally {
    await printer?.close().catch(() => undefined);
    await page.close();
  }
}
