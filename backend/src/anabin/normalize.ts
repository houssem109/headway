import { createHash } from "node:crypto";
import { normalizeSearch } from "./search.js";
import type {
  AnabinAccessRule,
  AnabinBac,
  AnabinDegree,
  AnabinInstitution,
  InstitutionSector,
  InstitutionStatus,
} from "./types.js";
import { ANABIN_SOURCES, institutionPageUrl } from "./types.js";

type Named = { nameShort?: string | null; _id?: string; id?: string };

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function idOf(value: unknown): string {
  if (!value || typeof value !== "object") {
    return typeof value === "string" ? value : "";
  }

  const record = value as Named;
  return text(record._id || record.id);
}

export function frenchLabel(value: string): string {
  const parts = value
    .split("/")
    .map((part) => part.trim())
    .filter(Boolean);
  const preferred = parts.find((part) =>
    /dipl[oô]me|licence|mast[eè]re|ma[iî]trise|doctorat|bachelor|baccalaur/i.test(part),
  );
  return (preferred || parts.at(-1) || value).replace(/\s+/g, " ").trim();
}

export function normalizeStatus(value: string): InstitutionStatus {
  const compact = value.replace(/\s+/g, "");
  if (compact === "H+") return "H+";
  if (compact === "H+/-" || compact === "H+-") return "H+/-";
  if (compact === "H-") return "H-";
  return "";
}

export function mapSector(typeLabel: string): InstitutionSector {
  if (/milit/i.test(typeLabel)) return "Militaire";
  if (/privat/i.test(typeLabel)) return "Privé";
  if (/staatlich|hochschul/i.test(typeLabel)) return "Public";
  return "";
}

export function bacSectionLabel(raw: string): string {
  const name = raw.replace(/^Section:\s*/i, "").trim();
  const map: Record<string, string> = {
    Mathematiques: "Mathématiques",
    "Sciences Experimentales": "Sciences Expérimentales",
    Lettres: "Lettres",
    Technique: "Technique",
    Informatique: "Informatique",
    "Economie et Gestion": "Economie et Gestion",
  };
  return map[name] || name;
}

function alternativeNames(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item) => (item && typeof item === "object" ? text((item as Named).nameShort) : ""))
    .filter(Boolean);
}

function hashRecord(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

export function normalizeDegree(raw: Record<string, unknown>): AnabinDegree | null {
  const id = idOf(raw);
  const title = text(raw.nameShort).replace(/\s+/g, " ");
  if (!id || !title) {
    return null;
  }

  const degreeType = (raw.degreeType || {}) as Record<string, unknown>;
  const equivalences = Array.isArray(raw.equivalences) ? raw.equivalences : [];
  const typeEquivalences = Array.isArray(degreeType.equivalences) ? degreeType.equivalences : [];
  const firstEquivalence = (equivalences[0] || typeEquivalences[0] || {}) as Record<string, unknown>;
  const germanType = (firstEquivalence.degreeType || {}) as Record<string, unknown>;
  const institutions = Array.isArray(raw.institutions) ? raw.institutions : [];
  const field = (raw.fieldOfStudy || {}) as Record<string, unknown>;

  const record = {
    id,
    title,
    titleFr: frenchLabel(title),
    titleDe: text(raw.nameGerman),
    level: frenchLabel(text(degreeType.nameShort)),
    levelRaw: text(degreeType.nameShort),
    equivalence: text(firstEquivalence.equivalenceClass),
    germanReference: text(germanType.nameShort),
    fieldOfStudy: frenchLabel(text(field.nameShort)),
    institutionIds: institutions.map(idOf).filter(Boolean),
    officialUrl: ANABIN_SOURCES.degrees,
  };

  const searchText = normalizeSearch(
    [
      record.title,
      record.titleFr,
      record.titleDe,
      record.level,
      record.levelRaw,
      record.equivalence,
      record.germanReference,
      record.fieldOfStudy,
      ...alternativeNames(raw.alternativeNames),
      ...institutions.map((item) =>
        item && typeof item === "object" ? text((item as Named).nameShort) : "",
      ),
    ].join(" "),
  );

  return { ...record, searchText, hash: hashRecord({ ...record, searchText }) };
}

export function normalizeInstitution(raw: Record<string, unknown>): AnabinInstitution | null {
  const id = idOf(raw);
  const name = text(raw.nameShort);
  if (!id || !name) {
    return null;
  }

  const institutionType = (raw.institutionType || {}) as Record<string, unknown>;
  const status = (institutionType.status || {}) as Record<string, unknown>;
  const location = (raw.location || {}) as Record<string, unknown>;
  const parent = raw.parent;
  const degrees = Array.isArray(raw.degrees) ? raw.degrees : [];
  const typeLabel = text(institutionType.nameShort);

  const record = {
    id,
    name,
    acronym: text(raw.abbreviation),
    status: normalizeStatus(text(status.nameShort)),
    sector: mapSector(typeLabel),
    typeLabel,
    city: text(location.originName) || text(location.nameShort),
    website: text(raw.homepage),
    parentId: idOf(parent),
    parentName: parent && typeof parent === "object" ? text((parent as Named).nameShort) : "",
    degreeIds: degrees.map(idOf).filter(Boolean),
    officialUrl: institutionPageUrl(id),
  };

  const searchText = normalizeSearch(
    [
      record.name,
      record.acronym,
      record.city,
      record.parentName,
      record.status,
      record.sector,
      record.typeLabel,
      ...alternativeNames(raw.alternativeNames),
      ...alternativeNames(raw.aliasNames),
    ].join(" "),
  );

  return { ...record, searchText, hash: hashRecord({ ...record, searchText }) };
}

function readRules(casegroups: unknown): AnabinAccessRule[] {
  if (!Array.isArray(casegroups)) {
    return [];
  }

  return casegroups.flatMap((group) => {
    if (!group || typeof group !== "object") {
      return [];
    }

    const item = group as Record<string, unknown>;
    const code = text(item.nameShort);
    const rules = Array.isArray(item.rules) ? item.rules : [];
    return rules.map((rule) => {
      const entry = (rule || {}) as Record<string, unknown>;
      const ruletype = (entry.ruletype || {}) as Record<string, unknown>;
      return {
        code,
        access: text(ruletype.nameShort),
        institutionType: text(entry.institutiontype),
        bindingComment: text(entry.bindingComment),
      };
    });
  });
}

export function normalizeBac(raw: Record<string, unknown>): AnabinBac | null {
  const id = idOf(raw);
  const sectionRaw = text(raw.nameShort);
  if (!id || !sectionRaw) {
    return null;
  }

  const accessRules = readRules(raw.casegroups);
  const record = {
    id,
    section: bacSectionLabel(sectionRaw),
    sectionRaw,
    code: accessRules[0]?.code || "",
    accessRules,
    officialUrl: ANABIN_SOURCES.bac,
  };

  const searchText = normalizeSearch(
    [record.section, record.sectionRaw, record.code, ...accessRules.map((rule) => rule.access)].join(
      " ",
    ),
  );

  return { ...record, searchText, hash: hashRecord({ ...record, searchText }) };
}

export function reuseUnchanged<T extends { id: string; hash: string }>(
  previous: T[],
  next: T[],
): { records: T[]; written: number; unchanged: number } {
  const previousById = new Map(previous.map((item) => [item.id, item]));
  let written = 0;
  let unchanged = 0;

  const records = next.map((item) => {
    const existing = previousById.get(item.id);
    if (existing && existing.hash === item.hash) {
      unchanged += 1;
      return existing;
    }
    written += 1;
    return item;
  });

  return { records, written, unchanged };
}
