import type { AnabinRecordType } from "./types.js";
import { ANABIN_SOURCES } from "./types.js";

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function row(label: string, value: string) {
  if (!value) {
    return "";
  }

  return `<tr><th>${escapeHtml(label)}</th><td>${escapeHtml(value)}</td></tr>`;
}

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function named(value: unknown) {
  if (!value || typeof value !== "object") {
    return "";
  }
  return text((value as { nameShort?: string }).nameShort);
}

export function officialFicheHtml(type: AnabinRecordType, detail: Record<string, unknown>) {
  const title = text(detail.nameShort) || "Anabin fiche";
  const source =
    type === "degree"
      ? ANABIN_SOURCES.degrees
      : type === "institution"
        ? ANABIN_SOURCES.institutions
        : ANABIN_SOURCES.bac;

  const rows: string[] = [
    row("Anabin ID", text(detail._id) || text(detail.id)),
    row("Land", named(detail.country) || "Tunesien"),
    row("Bezeichnung", title),
    row("Deutsche Übersetzung", text(detail.nameGerman)),
  ];

  if (type === "degree") {
    const degreeType = (detail.degreeType || {}) as Record<string, unknown>;
    const equivalences = Array.isArray(detail.equivalences) ? detail.equivalences : [];
    const first = (equivalences[0] || {}) as Record<string, unknown>;
    const institutions = Array.isArray(detail.institutions) ? detail.institutions : [];
    rows.push(
      row("Abschlusstyp", named(degreeType)),
      row("Studienrichtung", named(detail.fieldOfStudy)),
      row("Bewertung", text(first.equivalenceClass)),
      row("Deutsche Referenz", named(first.degreeType)),
      row(
        "Institutionen",
        institutions.map((item) => named(item)).filter(Boolean).join("; "),
      ),
    );
  }

  if (type === "institution") {
    const institutionType = (detail.institutionType || {}) as Record<string, unknown>;
    const status = (institutionType.status || {}) as Record<string, unknown>;
    const location = (detail.location || {}) as Record<string, unknown>;
    const parent = detail.parent;
    rows.push(
      row("Status", text(status.nameShort)),
      row("Institutionstyp", named(institutionType)),
      row("Ort", text(location.originName)),
      row("Übergeordnete Institution", named(parent)),
      row("Homepage", text(detail.homepage)),
      row(
        "Adresse",
        text(detail.address)
          .replace(/<br\s*\/?>/gi, ", ")
          .replace(/<[^>]+>/g, " ")
          .replace(/\s+/g, " ")
          .trim(),
      ),
    );
  }

  if (type === "bac") {
    const groups = Array.isArray(detail.casegroups) ? detail.casegroups : [];
    const rules = groups.flatMap((group) => {
      const item = (group || {}) as Record<string, unknown>;
      const code = text(item.nameShort);
      const entries = Array.isArray(item.rules) ? item.rules : [];
      return entries.map((rule) => {
        const entry = (rule || {}) as Record<string, unknown>;
        const ruletype = (entry.ruletype || {}) as Record<string, unknown>;
        return [code, text(ruletype.nameShort), text(entry.institutiontype), text(entry.bindingComment)]
          .filter(Boolean)
          .join(" · ");
      });
    });
    rows.push(row("Bewertung Schulabschluss", rules.join(" | ")));
  }

  return `<!doctype html>
<html lang="de">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)} · anabin</title>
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
    <h1>${escapeHtml(title)}</h1>
    <p>Live print from ${escapeHtml(source)}</p>
  </header>
  <table>${rows.join("")}</table>
  <footer>
    Source: ${escapeHtml(ANABIN_SOURCES.home)}. This print is for personal document preparation and does not replace a ZAB Statement of Comparability.
    Verify the current record on anabin.kmk.org before applying.
  </footer>
</body>
</html>`;
}
