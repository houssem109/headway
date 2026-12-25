import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import PDFDocument from "pdfkit";
import { containsArabic, splitScriptRuns, visualPdfText, type ScriptRun } from "./arabicPdf.js";
import { officialFicheModel } from "./ficheModel.js";
import type { AnabinRecordType } from "./types.js";
import { ANABIN_SOURCES } from "./types.js";

const PAGE_MARGIN = 48;
const LABEL_WIDTH = 148;
const ROW_PAD_X = 8;
const ROW_PAD_Y = 7;
const FONT_SIZE = 10.5;
const TITLE_SIZE = 16;
const FOOTER_SIZE = 9;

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

function measureRuns(doc: PDFKit.PDFDocument, runs: ScriptRun[], width: number, size: number) {
  doc.fontSize(size);
  let lineWidth = 0;
  let lines = 1;
  const lineHeight = size * 1.35;

  const tokens = runs.flatMap((run) =>
    run.text.split(/(\s+)/).filter(Boolean).map((text) => ({ text, arabic: run.arabic })),
  );

  for (const token of tokens) {
    doc.font(token.arabic ? "Naskh" : "Sans");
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

function drawRuns(
  doc: PDFKit.PDFDocument,
  runs: ScriptRun[],
  x: number,
  y: number,
  width: number,
  size: number,
  color: string,
) {
  doc.fontSize(size).fillColor(color);
  let cursorX = x;
  let cursorY = y;
  const lineHeight = size * 1.35;
  const right = x + width;

  const tokens = runs.flatMap((run) =>
    run.text.split(/(\s+)/).filter(Boolean).map((text) => ({ text, arabic: run.arabic })),
  );

  const write = (text: string, arabic: boolean) => {
    doc.font(arabic ? "Naskh" : "Sans");
    doc.text(text, cursorX, cursorY, { lineBreak: false });
    cursorX += doc.widthOfString(text);
  };

  for (const token of tokens) {
    doc.font(token.arabic ? "Naskh" : "Sans");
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

function preparedRuns(value: string) {
  return splitScriptRuns(visualPdfText(value));
}

function ensureSpace(doc: PDFKit.PDFDocument, needed: number) {
  const bottom = doc.page.height - PAGE_MARGIN;
  if (doc.y + needed <= bottom) {
    return;
  }
  doc.addPage();
  doc.y = PAGE_MARGIN;
}

export async function renderFichePdf(type: AnabinRecordType, detail: Record<string, unknown>): Promise<Buffer> {
  const fiche = officialFicheModel(type, detail);
  const sans = fontPath("NotoSans-Regular.ttf");
  const naskh = fontPath("NotoNaskhArabic-Regular.ttf");

  const doc = new PDFDocument({
    size: "A4",
    margin: PAGE_MARGIN,
    info: {
      Title: fiche.title,
      Author: "Headaway",
      Subject: "Anabin fiche print for personal document preparation",
    },
  });

  doc.registerFont("Sans", sans);
  doc.registerFont("Naskh", naskh);

  const chunks: Buffer[] = [];
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (chunk: Buffer) => {
      chunks.push(chunk);
    });
    doc.on("end", () => {
      resolve(Buffer.concat(chunks));
    });
    doc.on("error", reject);
  });

  const contentWidth = doc.page.width - PAGE_MARGIN * 2;
  const valueWidth = contentWidth - LABEL_WIDTH;

  doc.font("Sans").fontSize(9).fillColor("#14684e").text("KMK / ZAB · ANABIN", PAGE_MARGIN, PAGE_MARGIN, {
    width: contentWidth,
  });
  doc.moveDown(0.35);
  const titleRuns = preparedRuns(fiche.title);
  const titleHeight = measureRuns(doc, titleRuns, contentWidth, TITLE_SIZE);
  drawRuns(doc, titleRuns, PAGE_MARGIN, doc.y, contentWidth, TITLE_SIZE, "#1b2b24");
  doc.y += titleHeight + 4;
  doc.font("Sans").fontSize(10).fillColor("#456055").text(`Live print from ${fiche.source}`, PAGE_MARGIN, doc.y, {
    width: contentWidth,
  });
  doc.moveDown(0.8);
  doc
    .moveTo(PAGE_MARGIN, doc.y)
    .lineTo(PAGE_MARGIN + contentWidth, doc.y)
    .lineWidth(2)
    .strokeColor("#14684e")
    .stroke();
  doc.moveDown(0.8);

  for (const row of fiche.rows) {
    const labelRuns = preparedRuns(row.label);
    const valueRuns = preparedRuns(row.value);
    const labelHeight = measureRuns(doc, labelRuns, LABEL_WIDTH - ROW_PAD_X * 2, FONT_SIZE);
    const valueHeight = measureRuns(doc, valueRuns, valueWidth - ROW_PAD_X * 2, FONT_SIZE);
    const rowHeight = Math.max(labelHeight, valueHeight) + ROW_PAD_Y * 2;
    ensureSpace(doc, rowHeight);

    const top = doc.y;
    doc.rect(PAGE_MARGIN, top, LABEL_WIDTH, rowHeight).fillAndStroke("#eef6f1", "#d5e3db");
    doc.rect(PAGE_MARGIN + LABEL_WIDTH, top, valueWidth, rowHeight).fillAndStroke("#ffffff", "#d5e3db");
    drawRuns(doc, labelRuns, PAGE_MARGIN + ROW_PAD_X, top + ROW_PAD_Y, LABEL_WIDTH - ROW_PAD_X * 2, FONT_SIZE, "#1b2b24");
    drawRuns(
      doc,
      valueRuns,
      PAGE_MARGIN + LABEL_WIDTH + ROW_PAD_X,
      top + ROW_PAD_Y,
      valueWidth - ROW_PAD_X * 2,
      FONT_SIZE,
      "#1b2b24",
    );
    doc.y = top + rowHeight;
  }

  const footer =
    `Source: ${ANABIN_SOURCES.home}. This print is for personal document preparation and does not replace a ZAB Statement of Comparability. Verify the current record on anabin.kmk.org before applying.`;
  ensureSpace(doc, 56);
  doc.moveDown(1);
  doc.font("Sans").fontSize(FOOTER_SIZE).fillColor("#456055").text(footer, PAGE_MARGIN, doc.y, {
    width: contentWidth,
  });

  if (containsArabic(fiche.title) || fiche.rows.some((row) => containsArabic(row.value))) {
    doc.info.Keywords = "Anabin, Tunisia, Arabic";
  }

  doc.end();
  return done;
}
