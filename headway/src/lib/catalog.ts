export type Level = "Bachelor" | "Master";
export type Entity = "university" | "program" | "test";
export type FieldType = "text" | "long_text" | "number" | "url" | "date" | "boolean" | "select" | "multi_select";
export type FieldValue = string | number | boolean | string[];
export type Extra = Record<string, FieldValue>;
export type Lang = "en" | "fr" | "ar";
export type Translations = { label?: Partial<Record<Lang, string>>; section?: Partial<Record<Lang, string>> };

export const LEVELS: Level[] = ["Bachelor", "Master"];
export const ENTITIES: Entity[] = ["program", "university", "test"];
export const FIELD_TYPES: FieldType[] = ["text", "long_text", "number", "url", "date", "boolean", "select", "multi_select"];

export type CatalogField = {
  entity: Entity;
  key: string;
  label: string;
  type: FieldType;
  options: string[];
  optionsSource: "" | "tests";
  appliesToLevel: Level | "both";
  section: string;
  translations: Translations;
  sortOrder: number;
};

export type AdminField = CatalogField & {
  id: string;
  required: boolean;
  showInStudentDetails: boolean;
  isArchived: boolean;
};

export type University = {
  id: string;
  name: string;
  state: string;
  city: string;
  logo: string | null;
  logoIsOfficial: boolean;
  website: string | null;
  extra: Extra;
};

export type AdminUniversity = University & { isPublished: boolean; sortOrder: number };
export type UniversityRow = AdminUniversity & { counts: { programs: number; bachelor: number; master: number } };

export type Program = {
  id: string;
  universityId: string;
  name: string;
  level: Level;
  category: string;
  extra: Extra;
};

export type AdminProgram = Program & { isPublished: boolean; sortOrder: number };
export type CatalogTest = { code: string; name: string; extra: Extra };
export type AdminTest = CatalogTest & { id: string };

export type PublicCatalog = { universities: University[]; programs: Program[]; fields: CatalogField[] };
export type ProgramDetail = { program: Program; university: University; fields: CatalogField[]; tests: CatalogTest[] };

export type Choice = {
  id: string;
  programId: string | null;
  snapshot: { name: string; level: Level; universityId: string; university: string; city: string };
  createdAt: string;
};

export function fill(template: string, values: Record<string, string | number>) {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) => (key in values ? String(values[key]) : whole));
}

export function fieldLabel(field: CatalogField, locale: Lang) {
  return field.translations?.label?.[locale] || field.label;
}

export function sectionLabel(field: CatalogField, locale: Lang) {
  return field.translations?.section?.[locale] || field.section;
}

export function fieldsFor<T extends CatalogField>(fields: T[], entity: Entity, level?: Level | "") {
  return fields
    .filter(
      (field) =>
        field.entity === entity &&
        (entity !== "program" || field.appliesToLevel === "both" || field.appliesToLevel === level),
    )
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

/** Groups fields by section, in the order each section first appears. */
export function groupBySection<T extends CatalogField>(fields: T[]) {
  const groups = new Map<string, T[]>();
  for (const field of fields) {
    const group = groups.get(field.section);
    if (group) group.push(field);
    else groups.set(field.section, [field]);
  }
  return [...groups].map(([section, items]) => ({ section, fields: items }));
}

export function hasValue(value: FieldValue | null | undefined): value is FieldValue {
  if (value === undefined || value === null) return false;
  if (typeof value === "string") return value.trim() !== "";
  if (Array.isArray(value)) return value.length > 0;
  return true;
}

export function safeUrl(value: unknown) {
  return typeof value === "string" && /^https?:\/\//i.test(value) ? value : "";
}

export function logoSrc(logo: string | null) {
  return logo && logo.startsWith("/api/catalog/logos/") ? `/backend${logo}` : "";
}

export function adminLogoSrc(university: { id: string; logo: string | null }) {
  if (!university.logo) return "";
  const version = university.logo.split("?")[1] ?? "";
  return `/backend/admin/catalog/universities/${university.id}/logo?${version}`;
}

export function initials(name: string) {
  return name.split(/\s+/).slice(0, 3).map((part) => part[0] ?? "").join("").toUpperCase();
}

export function normalize(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

export function uniqueSorted(values: string[]) {
  return [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b));
}

export function textOf(extra: Extra, key: string) {
  const value = extra[key];
  return typeof value === "string" ? value : "";
}

export function languageLevel(program: Program) {
  return textOf(program.extra, "required_language_level").match(/\b[A-C][12]\b/)?.[0] ?? "";
}

export function programCity(program: Program, university: University) {
  return textOf(program.extra, "city") || university.city;
}

export type CatalogFilters = { query: string; cycle: string; region: string; category: string; level: string };
export const emptyCatalogFilters: CatalogFilters = { query: "", cycle: "", region: "", category: "", level: "" };

export type CatalogEntry = { program: Program; university: University; city: string; level: string; search: string };

export function buildEntries(catalog: PublicCatalog): CatalogEntry[] {
  const universities = new Map(catalog.universities.map((u) => [u.id, u]));
  const rank = new Map(catalog.universities.map((u, index) => [u.id, index]));
  const ordered = [...catalog.programs].sort(
    (a, b) => (rank.get(a.universityId) ?? 0) - (rank.get(b.universityId) ?? 0),
  );
  return ordered.flatMap((program) => {
    const university = universities.get(program.universityId);
    if (!university) return [];
    const city = programCity(program, university);
    const search = normalize(
      [
        university.name, city, university.state, program.name, program.category,
        textOf(program.extra, "teaching_language"), textOf(program.extra, "required_language_level"),
      ].join(" "),
    );
    return [{ program, university, city, level: languageLevel(program), search }];
  });
}

export function filterEntries(entries: CatalogEntry[], filters: CatalogFilters) {
  const query = normalize(filters.query.trim());
  return entries.filter(
    (entry) =>
      (!filters.cycle || entry.program.level === filters.cycle) &&
      (!filters.region || entry.university.state === filters.region) &&
      (!filters.category || entry.program.category === filters.category) &&
      (!filters.level || entry.level === filters.level) &&
      (!query || entry.search.includes(query)),
  );
}

export function groupByUniversity(entries: CatalogEntry[]) {
  const groups = new Map<string, CatalogEntry[]>();
  for (const entry of entries) {
    const group = groups.get(entry.university.id);
    if (group) group.push(entry);
    else groups.set(entry.university.id, [entry]);
  }
  return groups;
}

export function paginate<T>(items: T[], page: number, size: number) {
  const pages = Math.max(1, Math.ceil(items.length / size));
  const current = Math.max(0, Math.min(page, pages - 1));
  return { items: items.slice(current * size, (current + 1) * size), page: current, pages };
}
