export type PrintSummaryLine = {
  label: string;
  value: string;
};

export type PrintTable = {
  kind: "kv" | "grid";
  headers: string[];
  rows: string[][];
};

export type PrintBlock =
  | { type: "heading"; text: string }
  | { type: "table"; table: PrintTable }
  | { type: "text"; text: string };

export type PrintSection = {
  title: string;
  blocks: PrintBlock[];
};

export type OfficialPrintDocument = {
  officialUrl: string;
  summary: PrintSummaryLine[];
  sections: PrintSection[];
};

export const OFFICIAL_PRINT_URLS = {
  degree: "https://anabin.kmk.org/db/hochschulabschluesse",
  institution: "https://anabin.kmk.org/db/institutionen",
  bac: "https://anabin.kmk.org/db/schulabschluesse-mit-hochschulzugang",
} as const;

const DEGREE_COLUMN_WIDTHS: Record<string, string[]> = {
  "Beschreibung|2": ["39%", "61%"],
  "Bewertung|3": ["49%", "28%", "23%"],
  "Verleihende Institutionen|5": ["43%", "10%", "22%", "12%", "13%"],
};

export function germanCaps(value: string) {
  return value.toLocaleUpperCase("de-DE");
}

export function formatPrintStamp(date = new Date()) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function officialPrintHeaderTemplate(stamp: string, officialUrl: string) {
  return `<div style="width:100%; box-sizing:border-box; padding:4mm 18mm 0 22mm; color:#222222; font-size:8pt; font-family:'Segoe UI', Arial, sans-serif; -webkit-print-color-adjust:exact;">
    <table style="width:100%; border-collapse:collapse; border:0;">
      <tr>
        <td style="width:28%; border:0; padding:0; text-align:left; vertical-align:top; color:#222222; font-size:8pt; font-weight:400;">${escapeHtml(stamp)}</td>
        <td style="width:44%; border:0; padding:0; text-align:center; vertical-align:top; color:#222222; font-size:8pt; font-weight:400;">${escapeHtml(officialUrl)}</td>
        <td style="width:28%; border:0; padding:0;"></td>
      </tr>
    </table>
  </div>`;
}

export function officialPrintFooterTemplate() {
  return `<div style="width:100%; box-sizing:border-box; padding:0 18mm 4mm 22mm; color:#222222; font-size:8pt; font-family:'Segoe UI', Arial, sans-serif;">
    <table style="width:100%; border-collapse:collapse; border:0;">
      <tr>
        <td style="width:50%; border:0; padding:0; text-align:left; vertical-align:bottom; color:#222222; font-size:8pt; font-weight:400;">about:blank</td>
        <td style="width:50%; border:0; padding:0; text-align:right; vertical-align:bottom; color:#222222; font-size:8pt; font-weight:400;"><span class="pageNumber"></span>/<span class="totalPages"></span></td>
      </tr>
    </table>
  </div>`;
}

export const OFFICIAL_PRINT_MARGINS = {
  top: "15mm",
  bottom: "15mm",
  left: "22mm",
  right: "18mm",
} as const;

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function columnWidths(sectionTitle: string, columnCount: number) {
  const mapped = DEGREE_COLUMN_WIDTHS[`${sectionTitle}|${columnCount}`];
  if (mapped) {
    return mapped;
  }
  if (columnCount === 2) {
    return ["39%", "61%"];
  }
  const width = `${(100 / Math.max(columnCount, 1)).toFixed(2)}%`;
  return Array.from({ length: columnCount }, () => width);
}

function renderTable(sectionTitle: string, table: PrintTable) {
  const columnCount = Math.max(
    table.headers.length,
    ...table.rows.map((row) => row.length),
    table.kind === "kv" ? 2 : 0,
  );
  const widths = columnWidths(sectionTitle, columnCount);
  const cols = widths.map((width) => `<col style="width:${width}" />`).join("");

  const headerRow =
    table.kind === "grid" && table.headers.length
      ? `<tr>${table.headers
          .map((header) => `<th>${escapeHtml(germanCaps(header))}</th>`)
          .join("")}</tr>`
      : "";

  const bodyRows = table.rows
    .map((row) => {
      const cells = Array.from({ length: columnCount }, (_, index) => row[index] || "");
      if (table.kind === "kv") {
        return `<tr><th>${escapeHtml(germanCaps(cells[0] || ""))}</th><td>${escapeHtml(cells[1] || "")}</td></tr>`;
      }
      return `<tr>${cells.map((cell) => `<td>${escapeHtml(cell)}</td>`).join("")}</tr>`;
    })
    .join("");

  return `<table>
    <colgroup>${cols}</colgroup>
    <tbody>${headerRow}${bodyRows}</tbody>
  </table>`;
}

export function renderOfficialPrintHtml(doc: OfficialPrintDocument) {
  const summary = doc.summary
    .map(
      (line) =>
        `<p><b>${escapeHtml(line.label)}:</b> ${escapeHtml(line.value)}</p>`,
    )
    .join("");

  const sections = doc.sections
    .map((section) => {
      const body = section.blocks
        .map((block) => {
          if (block.type === "heading") {
            return `<h3>${escapeHtml(germanCaps(block.text))}</h3>`;
          }
          if (block.type === "text") {
            return `<p class="note">${escapeHtml(block.text)}</p>`;
          }
          return renderTable(section.title, block.table);
        })
        .join("");

      return `<section class="fiche-section">
        <h2><span class="bullet">•</span><span>${escapeHtml(section.title)}</span></h2>
        <div class="section-body">${body}</div>
      </section>`;
    })
    .join("");

  return `<!doctype html>
<html lang="de">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(doc.officialUrl)}</title>
  <style>
    @page { size: A4 portrait; }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #111111;
    }
    body {
      font-family: "Segoe UI", "Open Sans", Arial, "DejaVu Sans", sans-serif;
      font-size: 11pt;
      line-height: 1.45;
      color: #111111;
    }
    .summary p {
      margin: 0;
      font-size: 11pt;
      line-height: 1.45;
      color: #111111;
      font-weight: 400;
    }
    .summary p + p { margin-top: 6px; }
    .summary b { font-weight: 700; }
    .fiche-section { margin-top: 14px; }
    .fiche-section h2 {
      display: flex;
      align-items: baseline;
      gap: 12px;
      margin: 14px 0 8px;
      font-family: Georgia, "Times New Roman", Times, serif;
      font-size: 16.5pt;
      font-weight: 400;
      line-height: 1.2;
      color: #000000;
    }
    .fiche-section h2 .bullet { flex: 0 0 auto; }
    .section-body { margin-left: calc(0.7em + 12px); }
    .section-body h3 {
      margin: 10px 0 6px;
      font-family: "Segoe UI", "Open Sans", Arial, "DejaVu Sans", sans-serif;
      font-size: 9.5pt;
      font-weight: 400;
      line-height: 1.55;
      color: #111111;
    }
    .section-body .note {
      margin: 0 0 8px;
      font-size: 9.5pt;
      line-height: 1.55;
      color: #111111;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      background: #ffffff;
      margin: 0 0 8px;
    }
    th, td {
      border: 1px solid #c8c8c8;
      background: #ffffff;
      color: #111111;
      font-family: "Segoe UI", "Open Sans", Arial, "DejaVu Sans", sans-serif;
      font-size: 9.5pt;
      font-weight: 400;
      line-height: 1.55;
      text-align: left;
      vertical-align: top;
      padding: 6px 8px;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }
    th { font-weight: 400; }
    tr { break-inside: avoid; page-break-inside: avoid; }
  </style>
</head>
<body>
  <div class="summary">${summary}</div>
  ${sections}
</body>
</html>`;
}
