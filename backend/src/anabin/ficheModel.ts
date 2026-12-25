import type { AnabinRecordType } from "./types.js";
import { ANABIN_SOURCES } from "./types.js";

export type FicheRow = {
  label: string;
  value: string;
};

export type FicheModel = {
  title: string;
  source: string;
  rows: FicheRow[];
};

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function named(value: unknown) {
  if (!value || typeof value !== "object") {
    return "";
  }
  return text((value as { nameShort?: string }).nameShort);
}

function pushRow(rows: FicheRow[], label: string, value: string) {
  if (value) {
    rows.push({ label, value });
  }
}

export function ficheSource(type: AnabinRecordType) {
  if (type === "degree") {
    return ANABIN_SOURCES.degrees;
  }
  if (type === "institution") {
    return ANABIN_SOURCES.institutions;
  }
  return ANABIN_SOURCES.bac;
}

export function officialFicheModel(type: AnabinRecordType, detail: Record<string, unknown>): FicheModel {
  const title = text(detail.nameShort) || "Anabin fiche";
  const rows: FicheRow[] = [];

  pushRow(rows, "Anabin ID", text(detail._id) || text(detail.id));
  pushRow(rows, "Land", named(detail.country) || "Tunesien");
  pushRow(rows, "Bezeichnung", title);
  pushRow(rows, "Deutsche Übersetzung", text(detail.nameGerman));

  if (type === "degree") {
    const degreeType = (detail.degreeType || {}) as Record<string, unknown>;
    const equivalences = Array.isArray(detail.equivalences) ? detail.equivalences : [];
    const first = (equivalences[0] || {}) as Record<string, unknown>;
    const institutions = Array.isArray(detail.institutions) ? detail.institutions : [];
    pushRow(rows, "Abschlusstyp", named(degreeType));
    pushRow(rows, "Studienrichtung", named(detail.fieldOfStudy));
    pushRow(rows, "Bewertung", text(first.equivalenceClass));
    pushRow(rows, "Deutsche Referenz", named(first.degreeType));
    pushRow(
      rows,
      "Institutionen",
      institutions.map((item) => named(item)).filter(Boolean).join("; "),
    );
  }

  if (type === "institution") {
    const institutionType = (detail.institutionType || {}) as Record<string, unknown>;
    const status = (institutionType.status || {}) as Record<string, unknown>;
    const location = (detail.location || {}) as Record<string, unknown>;
    pushRow(rows, "Status", text(status.nameShort));
    pushRow(rows, "Institutionstyp", named(institutionType));
    pushRow(rows, "Ort", text(location.originName));
    pushRow(rows, "Übergeordnete Institution", named(detail.parent));
    pushRow(rows, "Homepage", text(detail.homepage));
    pushRow(
      rows,
      "Adresse",
      text(detail.address)
        .replace(/<br\s*\/?>/gi, ", ")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim(),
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
    pushRow(rows, "Bewertung Schulabschluss", rules.join(" | "));
  }

  return {
    title,
    source: ficheSource(type),
    rows,
  };
}
