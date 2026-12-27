import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import PDFDocument from "pdfkit";
import { splitScriptRuns, visualPdfText, type ScriptRun } from "./arabicPdf.js";
import {
  formatPrintStamp,
  germanCaps,
  type OfficialPrintDocument,
  type PrintTable,
} from "./printLayout.js";

const MM = 72 / 25.4;
const PAGE_LEFT = 22 * MM;
const PAGE_RIGHT = 18 * MM;
const PAGE_TOP = 15 * MM;
const PAGE_BOTTOM = 15 * MM;
const HEADER_TOP = 7 * MM;
const FOOTER_BOTTOM = 7 * MM;
const CELL_PAD_X = 6;
const CELL_PAD_Y = 5;
const BODY_SIZE = 9.5;
const SUMMARY_SIZE = 11;
const HEADING_SIZE = 16.5;
const CHROME_SIZE = 8;

function fontDir() {
  return path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../assets/fonts");
}

function fontPath(name: string) {
  const file = path.join(fontDir(), name);
  if (!existsSync(file)) {
    throw new Error(`Anabin PDF font is missing: ${name}`);
  }
  return file;
}

function preparedRuns(value: string) {
  return splitScriptRuns(visualPdfText(value));
}

function contentWidth(doc: PDFKit.PDFDocument) {
  return doc.page.width - PAGE_LEFT - PAGE_RIGHT;
}

function measureLine(doc: PDFKit.PDFDocument, runs: ScriptRun[], width: number, size: number, bold = false) {
  doc.fontSize(size);
  let lineWidth = 0;
  let lines = 1;
  const lineHeight = size * 1.45;
  const tokens = runs.flatMap((run) =>
    run.text.split(/(\s+)/).filter(Boolean).map((text) => ({ text, arabic: run.arabic })),
  );

  for (const token of tokens) {
    doc.font(token.arabic ? "Naskh" : bold ? "SansBold" : "Sans");
    const tokenWidth = doc.widthOfString(token.text);
    if (tokenWidth > width) {
      for (const char of token.text) {
        const charWidth = doc.widthOfString(char);
        if (lineWidth + charWidth > width && lineWidth > 0) {
          lines += 1;
          lineWidth = 0;
        }
        lineWidth += charWidth;
      }
      continue;
    }
    if (lineWidth + tokenWidth > width && lineWidth > 0 && token.text.trim()) {
      lines += 1;
      lineWidth = 0;
    }
    lineWidth += tokenWidth;
  }

  return Math.max(lineHeight, lines * lineHeight);
}

function measureRuns(doc: PDFKit.PDFDocument, runs: ScriptRun[], width: number, size: number, bold = false) {
  const text = runs.map((run) => run.text).join("");
  return text
    .split("\n")
    .reduce((total, line) => total + measureLine(doc, preparedRuns(line), width, size, bold), 0);
}

function drawRuns(
  doc: PDFKit.PDFDocument,
  runs: ScriptRun[],
  x: number,
  y: number,
  width: number,
  size: number,
  color: string,
  bold = false,
) {
  const text = runs.map((run) => run.text).join("");
  const lines = text.split("\n");
  let cursorY = y;
  for (const line of lines) {
    cursorY = drawLine(doc, preparedRuns(line), x, cursorY, width, size, color, bold);
  }
  return cursorY;
}

function drawLine(
  doc: PDFKit.PDFDocument,
  runs: ScriptRun[],
  x: number,
  y: number,
  width: number,
  size: number,
  color: string,
  bold = false,
) {
  doc.fontSize(size).fillColor(color);
  let cursorX = x;
  let cursorY = y;
  const lineHeight = size * 1.45;
  const right = x + width;
  const tokens = runs.flatMap((run) =>
    run.text.split(/(\s+)/).filter(Boolean).map((text) => ({ text, arabic: run.arabic })),
  );

  const write = (text: string, arabic: boolean) => {
    doc.font(arabic ? "Naskh" : bold ? "SansBold" : "Sans");
    doc.text(text, cursorX, cursorY, { lineBreak: false });
    cursorX += doc.widthOfString(text);
  };

  for (const token of tokens) {
    doc.font(token.arabic ? "Naskh" : bold ? "SansBold" : "Sans");
    const tokenWidth = doc.widthOfString(token.text);
    if (tokenWidth > width) {
      for (const char of token.text) {
        const charWidth = doc.widthOfString(char);
        if (cursorX + charWidth > right && cursorX > x) {
          cursorX = x;
          cursorY += lineHeight;
        }
        write(char, token.arabic);
      }
      continue;
    }
    if (cursorX + tokenWidth > right && cursorX > x && token.text.trim()) {
      cursorX = x;
      cursorY += lineHeight;
    }
    write(token.text, token.arabic);
  }

  return cursorY + lineHeight;
}

function ensureSpace(doc: PDFKit.PDFDocument, needed: number) {
  if (doc.y + needed <= doc.page.height - PAGE_BOTTOM) {
    return;
  }
  doc.addPage();
  doc.y = PAGE_TOP;
}

function columnFractions(sectionTitle: string, count: number) {
  if (sectionTitle === "Beschreibung" && count === 2) {
    return [0.39, 0.61];
  }
  if (sectionTitle === "Bewertung" && count === 3) {
    return [0.49, 0.28, 0.23];
  }
  if (sectionTitle === "Verleihende Institutionen" && count === 5) {
    return [0.43, 0.1, 0.22, 0.12, 0.13];
  }
  if (count === 2) {
    return [0.39, 0.61];
  }
  return Array.from({ length: count }, () => 1 / Math.max(count, 1));
}

function tableRows(table: PrintTable) {
  return table.kind === "grid" && table.headers.length
    ? [table.headers.map((header) => germanCaps(header)), ...table.rows]
    : table.rows.map((row) => (table.kind === "kv" ? [germanCaps(row[0] || ""), row[1] || ""] : row));
}

function tableRowHeight(
  doc: PDFKit.PDFDocument,
  row: string[],
  widths: number[],
  width: number,
  columnCount: number,
) {
  const cells = Array.from({ length: columnCount }, (_, index) => row[index] || "");
  const heights = cells.map((cell, index) =>
    measureRuns(doc, preparedRuns(cell), Math.max((widths[index] || width) - CELL_PAD_X * 2, 12), BODY_SIZE),
  );
  return Math.max(...heights, BODY_SIZE * 1.45) + CELL_PAD_Y * 2;
}

function tableLeadHeight(doc: PDFKit.PDFDocument, sectionTitle: string, table: PrintTable, width: number) {
  const columnCount = Math.max(table.headers.length, ...table.rows.map((row) => row.length), table.kind === "kv" ? 2 : 0);
  const widths = columnFractions(sectionTitle, columnCount).map((fraction) => width * fraction);
  const rows = tableRows(table);
  return rows.slice(0, 2).reduce((total, row) => total + tableRowHeight(doc, row, widths, width, columnCount), 0);
}

function drawTable(doc: PDFKit.PDFDocument, sectionTitle: string, table: PrintTable, left: number, width: number) {
  const columnCount = Math.max(table.headers.length, ...table.rows.map((row) => row.length), table.kind === "kv" ? 2 : 0);
  const fractions = columnFractions(sectionTitle, columnCount);
  const widths = fractions.map((fraction) => width * fraction);
  const rows = tableRows(table);

  const rowHeights = rows.map((row) => tableRowHeight(doc, row, widths, width, columnCount));

  for (const [rowIndex, row] of rows.entries()) {
    const cells = Array.from({ length: columnCount }, (_, index) => row[index] || "");
    const rowHeight = rowHeights[rowIndex] || BODY_SIZE * 1.45 + CELL_PAD_Y * 2;
    const keepWithNext = rowIndex === 0 && rows.length > 1 ? rowHeight + (rowHeights[1] || 0) : rowHeight;
    ensureSpace(doc, keepWithNext);
    const top = doc.y;
    let x = left;
    cells.forEach((cell, index) => {
      const cellWidth = widths[index] || width;
      doc.rect(x, top, cellWidth, rowHeight).strokeColor("#c8c8c8").lineWidth(0.8).stroke();
      drawRuns(
        doc,
        preparedRuns(cell),
        x + CELL_PAD_X,
        top + CELL_PAD_Y,
        cellWidth - CELL_PAD_X * 2,
        BODY_SIZE,
        "#111111",
      );
      x += cellWidth;
    });
    doc.y = top + rowHeight;
  }
  doc.y += 8;
}

function drawChrome(doc: PDFKit.PDFDocument, officialUrl: string, stamp: string) {
  const range = doc.bufferedPageRange();
  for (let index = 0; index < range.count; index += 1) {
    doc.switchToPage(range.start + index);
    const width = contentWidth(doc);
    doc.font("Sans").fontSize(CHROME_SIZE).fillColor("#222222");
    doc.text(stamp, PAGE_LEFT, HEADER_TOP, { width: width * 0.28, lineBreak: false });
    doc.text(officialUrl, PAGE_LEFT, HEADER_TOP, { width, align: "center", lineBreak: false });
    const footerY = doc.page.height - FOOTER_BOTTOM - CHROME_SIZE;
    doc.text("about:blank", PAGE_LEFT, footerY, { width: width * 0.5, lineBreak: false });
    doc.text(`${index + 1}/${range.count}`, PAGE_LEFT, footerY, { width, align: "right", lineBreak: false });
  }
}

export async function renderOfficialPrintPdf(model: OfficialPrintDocument, stamp = formatPrintStamp()): Promise<Buffer> {
  const doc = new PDFDocument({
    size: "A4",
    margin: 0,
    bufferPages: true,
    info: {
      Title: model.officialUrl,
      Author: "anabin",
    },
  });

  doc.registerFont("Sans", fontPath("NotoSans-Regular.ttf"));
  doc.registerFont("SansBold", "Helvetica-Bold");
  doc.registerFont("Naskh", fontPath("NotoNaskhArabic-Regular.ttf"));
  doc.registerFont("Serif", "Times-Roman");

  const chunks: Buffer[] = [];
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (chunk: Buffer) => {
      chunks.push(chunk);
    });
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  const width = contentWidth(doc);
  doc.y = PAGE_TOP;

  for (const [index, line] of model.summary.entries()) {
    const label = `${line.label}: `;
    doc.font("SansBold").fontSize(SUMMARY_SIZE);
    const labelWidth = doc.widthOfString(label);
    const valueRuns = preparedRuns(line.value);
    const valueHeight = measureRuns(doc, valueRuns, Math.max(width - labelWidth, 40), SUMMARY_SIZE);
    ensureSpace(doc, valueHeight);
    const top = doc.y;
    doc.font("SansBold").fontSize(SUMMARY_SIZE).fillColor("#111111").text(label, PAGE_LEFT, top, { lineBreak: false });
    drawRuns(doc, valueRuns, PAGE_LEFT + labelWidth, top, width - labelWidth, SUMMARY_SIZE, "#111111");
    doc.y = top + Math.max(SUMMARY_SIZE * 1.45, valueHeight) + (index === 0 ? 6 : 0);
  }

  const tableLeft = PAGE_LEFT + 16;
  const tableWidth = width - 16;

  for (const section of model.sections) {
    ensureSpace(doc, 28);
    doc.y += 14;
    doc.font("Serif").fontSize(HEADING_SIZE).fillColor("#000000");
    doc.text(`•  ${section.title}`, PAGE_LEFT, doc.y, { width, lineBreak: false });
    doc.y += HEADING_SIZE * 1.2 + 8;

    for (const [blockIndex, block] of section.blocks.entries()) {
      if (block.type === "heading") {
        const heading = germanCaps(block.text);
        const height = measureRuns(doc, preparedRuns(heading), tableWidth, BODY_SIZE);
        const next = section.blocks[blockIndex + 1];
        const following = next?.type === "table" ? tableLeadHeight(doc, section.title, next.table, tableWidth) + 8 : 0;
        ensureSpace(doc, height + 8 + following);
        drawRuns(doc, preparedRuns(heading), tableLeft, doc.y, tableWidth, BODY_SIZE, "#111111");
        doc.y += height + 6;
        continue;
      }
      if (block.type === "text") {
        const height = measureRuns(doc, preparedRuns(block.text), tableWidth, BODY_SIZE);
        ensureSpace(doc, height + 8);
        drawRuns(doc, preparedRuns(block.text), tableLeft, doc.y, tableWidth, BODY_SIZE, "#111111");
        doc.y += height + 8;
        continue;
      }
      drawTable(doc, section.title, block.table, tableLeft, tableWidth);
    }
  }

  drawChrome(doc, model.officialUrl, stamp);
  doc.end();
  return done;
}
