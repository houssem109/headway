import type { AnabinRecordType } from "./types.js";
import { ANABIN_SOURCES } from "./types.js";
import { officialFicheModel } from "./ficheModel.js";

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function officialFicheHtml(type: AnabinRecordType, detail: Record<string, unknown>) {
  const fiche = officialFicheModel(type, detail);
  const rows = fiche.rows
    .map((item) => `<tr><th>${escapeHtml(item.label)}</th><td>${escapeHtml(item.value)}</td></tr>`)
    .join("");

  return `<!doctype html>
<html lang="de">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(fiche.title)} · anabin</title>
  <style>
    body { font: 14px/1.45 "Segoe UI", sans-serif; color: #1b2b24; margin: 28px; }
    header { border-bottom: 3px solid #14684e; padding-bottom: 12px; margin-bottom: 18px; }
    .eyebrow { color: #14684e; font-size: 11px; letter-spacing: .14em; font-weight: 700; }
    h1 { font-size: 22px; margin: 8px 0 4px; }
    p { color: #456055; }
    table { width: 100%; border-collapse: collapse; }
    th, td { border: 1px solid #d5e3db; padding: 8px 10px; text-align: left; vertical-align: top; }
    th { width: 28%; background: #eef6f1; }
    footer { margin-top: 22px; font-size: 12px; color: #456055; }
  </style>
</head>
<body>
  <header>
    <div class="eyebrow">KMK / ZAB · ANABIN</div>
    <h1>${escapeHtml(fiche.title)}</h1>
    <p>Live print from ${escapeHtml(fiche.source)}</p>
  </header>
  <table>${rows}</table>
  <footer>
    Source: ${escapeHtml(ANABIN_SOURCES.home)}. This print is for personal document preparation and does not replace a ZAB Statement of Comparability.
    Verify the current record on anabin.kmk.org before applying.
  </footer>
</body>
</html>`;
}
