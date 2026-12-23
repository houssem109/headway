import type { SectionColumn, SectionData, SectionId, StudentDossier } from "../types.js";

const SECTION_KEYS: SectionColumn[] = [
  "profile_section",
  "passport_section",
  "studies_section",
  "university_section",
  "finance_section",
  "documents_section",
];

export const SECTION_COLUMNS: Record<SectionId, SectionColumn> = {
  profile: "profile_section",
  passport: "passport_section",
  studies: "studies_section",
  university: "university_section",
  finance: "finance_section",
  documents: "documents_section",
};

export function isSectionId(value: string): value is SectionId {
  return value in SECTION_COLUMNS;
}

function hasValue(value: unknown): boolean {
  if (value == null) return false;
  if (typeof value === "string") return value.trim().length > 0;
  if (typeof value === "object") {
    return Object.values(value).some(hasValue);
  }
  return true;
}

export function sectionIsComplete(section: SectionData | null | undefined): boolean {
  return Boolean(section && Object.values(section).some(hasValue));
}

export function computeProgress(dossier: Partial<StudentDossier>): number {
  const completed = SECTION_KEYS.filter((key) =>
    sectionIsComplete(dossier[key] ?? null),
  ).length;

  return Math.round((completed / SECTION_KEYS.length) * 100);
}
