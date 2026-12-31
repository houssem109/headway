export const LEVELS = ["Bachelor", "Master"] as const;
export const FIELD_LEVELS = ["both", "Bachelor", "Master"] as const;
export const ENTITIES = ["university", "program", "test"] as const;
export const FIELD_TYPES = [
  "text",
  "long_text",
  "number",
  "url",
  "date",
  "boolean",
  "select",
  "multi_select",
] as const;
export const LOCALES = ["en", "fr", "ar"] as const;

export type Level = (typeof LEVELS)[number];
export type FieldLevel = (typeof FIELD_LEVELS)[number];
export type Entity = (typeof ENTITIES)[number];
export type FieldType = (typeof FIELD_TYPES)[number];
export type Locale = (typeof LOCALES)[number];

export type FieldValue = string | number | boolean | string[];
export type Extra = Record<string, FieldValue>;
export type Translations = {
  label?: Partial<Record<Locale, string>>;
  section?: Partial<Record<Locale, string>>;
};

export type University = {
  id: string;
  name: string;
  state: string;
  city: string;
  logo: string | null;
  logoIsOfficial: boolean;
  website: string | null;
  isPublished: boolean;
  sortOrder: number;
  extra: Extra;
};

export type Logo = { mimeType: string; bytes: Buffer };

export type Program = {
  id: string;
  universityId: string;
  name: string;
  level: Level;
  category: string;
  isPublished: boolean;
  sortOrder: number;
  extra: Extra;
  sourceIndex: number | null;
};

export type Test = { id: string; code: string; name: string; extra: Extra };

export type FieldDefinition = {
  id: string;
  entity: Entity;
  key: string;
  label: string;
  type: FieldType;
  options: string[];
  /** "tests" takes the options from the tests table. */
  optionsSource: "" | "tests";
  appliesToLevel: FieldLevel;
  required: boolean;
  showInStudentDetails: boolean;
  section: string;
  translations: Translations;
  sortOrder: number;
  isArchived: boolean;
};

export type ChoiceSnapshot = {
  name: string;
  level: Level;
  universityId: string;
  university: string;
  city: string;
};

export type StudentChoice = {
  id: string;
  studentId: string;
  programId: string | null;
  snapshot: ChoiceSnapshot;
  createdAt: Date;
};

export type Tables = {
  university: University;
  program: Program;
  test: Test;
  field: FieldDefinition;
  choice: StudentChoice;
};
export type TableName = keyof Tables;

export class CatalogError extends Error {
  constructor(
    readonly status: number,
    readonly code: "VALIDATION" | "NOT_FOUND" | "CONFLICT",
    message: string,
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
  }
}

export const notFound = () => new CatalogError(404, "NOT_FOUND", "This item does not exist.");
export const conflict = (message: string, fields: Record<string, string> = {}) =>
  new CatalogError(409, "CONFLICT", message, fields);
export const invalid = (fields: Record<string, string>) =>
  new CatalogError(400, "VALIDATION", "Check the highlighted fields.", fields);
