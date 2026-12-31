import {
  ENTITIES,
  FIELD_LEVELS,
  FIELD_TYPES,
  LOCALES,
  invalid,
  type Entity,
  type Extra,
  type FieldDefinition,
  type FieldValue,
  type Level,
  type Translations,
} from "./types.js";

export const MAX_LOGO_BYTES = 2 * 1024 * 1024;

export function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

export function isHttpUrl(value: string): boolean {
  if (!/^https?:\/\/\S+$/i.test(value) || value.length > 2000) {
    return false;
  }
  try {
    return Boolean(new URL(value).hostname);
  } catch {
    return false;
  }
}

function isDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

function hasControlChars(value: string) {
  return /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value);
}

/** Reads only the listed keys from a request body and rejects everything else. */
export class Body {
  readonly errors: Record<string, string> = {};
  private readonly input: Record<string, unknown>;

  constructor(input: unknown, allowed: readonly string[]) {
    if (!isRecord(input)) {
      throw invalid({ body: "invalid" });
    }
    this.input = input;
    for (const key of Object.keys(input)) {
      if (!allowed.includes(key)) {
        this.errors[key] = "unknown";
      }
    }
  }

  has(key: string) {
    return Object.hasOwn(this.input, key);
  }

  raw(key: string): unknown {
    return this.has(key) ? this.input[key] : undefined;
  }

  text(key: string, fallback: string, options: { required?: boolean; max?: number } = {}): string {
    const value = this.has(key) ? this.input[key] : fallback;
    if (typeof value !== "string" || hasControlChars(value)) {
      this.errors[key] = "invalid";
      return fallback;
    }
    const trimmed = value.trim();
    if (options.required && !trimmed) {
      this.errors[key] = "required";
    } else if (trimmed.length > (options.max ?? 300)) {
      this.errors[key] = "too_long";
    }
    return trimmed;
  }

  url(key: string, fallback: string | null): string | null {
    if (this.has(key) && this.input[key] === null) {
      return null;
    }
    const value = this.text(key, fallback ?? "", { max: 2000 });
    if (value && !isHttpUrl(value)) {
      this.errors[key] = "url";
    }
    return value || null;
  }

  bool(key: string, fallback: boolean): boolean {
    const value = this.has(key) ? this.input[key] : fallback;
    if (typeof value !== "boolean") {
      this.errors[key] = "invalid";
      return fallback;
    }
    return value;
  }

  int(key: string, fallback: number): number {
    const value = this.has(key) ? this.input[key] : fallback;
    if (typeof value !== "number" || !Number.isInteger(value) || Math.abs(value) > 1_000_000) {
      this.errors[key] = "number";
      return fallback;
    }
    return value;
  }

  oneOf<T extends string>(key: string, allowed: readonly T[], fallback: T | ""): T {
    const value = this.has(key) ? this.input[key] : fallback;
    if (typeof value !== "string" || !(allowed as readonly string[]).includes(value)) {
      this.errors[key] = value === "" ? "required" : "option";
      return fallback as T;
    }
    return value as T;
  }

  done() {
    if (Object.keys(this.errors).length) {
      throw invalid(this.errors);
    }
  }
}

export function isEmpty(value: unknown): boolean {
  return (
    value === undefined ||
    value === null ||
    (typeof value === "string" && !value.trim()) ||
    (Array.isArray(value) && value.length === 0)
  );
}

export function activeFields(fields: FieldDefinition[], entity: Entity, level?: Level) {
  return fields
    .filter(
      (field) =>
        field.entity === entity &&
        !field.isArchived &&
        (entity !== "program" || !level || field.appliesToLevel === "both" || field.appliesToLevel === level),
    )
    .sort((a, b) => a.sortOrder - b.sortOrder || a.key.localeCompare(b.key));
}

export function fieldOptions(field: FieldDefinition, testCodes: string[]) {
  return field.optionsSource === "tests" ? testCodes : field.options;
}

/** Returns an error code, or "" when the value fits the field. */
export function checkValue(field: FieldDefinition, value: unknown, testCodes: string[]): string {
  const options = fieldOptions(field, testCodes);
  switch (field.type) {
    case "text":
    case "long_text":
      if (typeof value !== "string" || hasControlChars(value)) return "invalid";
      return value.length > (field.type === "text" ? 1000 : 10000) ? "too_long" : "";
    case "number":
      return typeof value === "number" && Number.isFinite(value) ? "" : "number";
    case "url":
      return typeof value === "string" && isHttpUrl(value) ? "" : "url";
    case "date":
      return typeof value === "string" && isDate(value) ? "" : "date";
    case "boolean":
      return typeof value === "boolean" ? "" : "invalid";
    case "select":
      return typeof value === "string" && options.includes(value) ? "" : "option";
    case "multi_select":
      return Array.isArray(value) &&
        value.every((item) => typeof item === "string" && options.includes(item)) &&
        new Set(value).size === value.length
        ? ""
        : "option";
  }
}

/**
 * Validates submitted custom values. Keys left out keep their stored value, and
 * values of archived or other-level fields are preserved untouched.
 */
export function mergeExtra(
  submitted: unknown,
  stored: Extra,
  fields: FieldDefinition[],
  testCodes: string[],
  errors: Record<string, string>,
): Extra {
  const input = submitted === undefined ? {} : submitted;
  if (!isRecord(input)) {
    errors.extra = "invalid";
    return stored;
  }

  const known = new Set(fields.map((field) => field.key));
  for (const key of Object.keys(input)) {
    if (!known.has(key)) {
      errors[`extra.${key}`] = "unknown";
    }
  }

  const next: Extra = { ...stored };
  for (const field of fields) {
    const name = `extra.${field.key}`;
    const sent = Object.hasOwn(input, field.key);
    const value = sent ? input[field.key] : Object.hasOwn(stored, field.key) ? stored[field.key] : undefined;

    if (isEmpty(value)) {
      if (field.required) {
        errors[name] = "required";
      }
      if (sent) {
        delete next[field.key];
      }
      continue;
    }

    if (sent) {
      const error = checkValue(field, value, testCodes);
      if (error) {
        errors[name] = error;
      } else {
        next[field.key] = value as FieldValue;
      }
    }
  }
  return next;
}

/** Only values of the given fields leave the server. */
export function pickExtra(extra: Extra, fields: FieldDefinition[]): Extra {
  const picked: Extra = {};
  for (const field of fields) {
    if (Object.hasOwn(extra, field.key)) {
      const value = extra[field.key];
      if (value !== undefined) {
        picked[field.key] = value;
      }
    }
  }
  return picked;
}

const RESERVED_KEYS = new Set([
  "id", "name", "state", "city", "logo", "logo_is_official", "website", "is_published", "sort_order",
  "extra", "university_id", "level", "category", "source_index", "code", "created_at", "updated_at",
  "constructor", "prototype",
]);

export function keyFromLabel(label: string, taken: Set<string>): string {
  let base = label
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 50)
    .replace(/_+$/, "");
  if (!base) base = "field";
  if (/^\d/.test(base)) base = `field_${base}`;

  let key = base;
  for (let n = 2; taken.has(key) || RESERVED_KEYS.has(key); n += 1) {
    key = `${base}_${n}`;
  }
  return key;
}

function readOptions(value: unknown, errors: Record<string, string>): string[] {
  if (!Array.isArray(value) || value.length > 200) {
    errors.options = "invalid";
    return [];
  }
  const options: string[] = [];
  for (const item of value) {
    const option = typeof item === "string" ? item.trim() : "";
    if (!option || option.length > 200 || hasControlChars(option)) {
      errors.options = "invalid";
    } else if (!options.includes(option)) {
      options.push(option);
    }
  }
  return options;
}

function readTranslations(value: unknown, errors: Record<string, string>): Translations {
  if (!isRecord(value)) {
    errors.translations = "invalid";
    return {};
  }
  const result: Translations = {};
  for (const [part, texts] of Object.entries(value)) {
    if ((part !== "label" && part !== "section") || !isRecord(texts)) {
      errors.translations = "invalid";
      continue;
    }
    const clean: NonNullable<Translations["label"]> = {};
    for (const [locale, text] of Object.entries(texts)) {
      const known = LOCALES.find((item) => item === locale);
      if (!known || typeof text !== "string" || text.length > 120 || hasControlChars(text)) {
        errors.translations = "invalid";
      } else if (text.trim()) {
        clean[known] = text.trim();
      }
    }
    result[part] = clean;
  }
  return result;
}

const EDITABLE_FIELD_KEYS = [
  "label", "options", "appliesToLevel", "required", "showInStudentDetails",
  "section", "translations", "sortOrder", "isArchived",
];

/** The key, entity and type are fixed once a field exists. */
export function readFieldInput(
  input: unknown,
  all: FieldDefinition[],
  current?: FieldDefinition,
): Omit<FieldDefinition, "id"> {
  const body = new Body(input, current ? EDITABLE_FIELD_KEYS : [...EDITABLE_FIELD_KEYS, "entity", "type"]);
  const entity = current?.entity ?? body.oneOf("entity", ENTITIES, "");
  const type = current?.type ?? body.oneOf("type", FIELD_TYPES, "");
  const siblings = all.filter((field) => field.entity === entity);
  const label = body.text("label", current?.label ?? "", { required: true, max: 120 });
  const isChoice = type === "select" || type === "multi_select";
  const optionsSource = current?.optionsSource ?? "";

  let options = body.has("options") ? readOptions(body.raw("options"), body.errors) : (current?.options ?? []);
  if (!isChoice || optionsSource) {
    if (body.has("options") && options.length) body.errors.options = "invalid";
    options = [];
  } else if (!options.length) {
    body.errors.options ??= "required";
  }

  const appliesToLevel = body.oneOf("appliesToLevel", FIELD_LEVELS, current?.appliesToLevel ?? "both");
  if (entity !== "program" && appliesToLevel !== "both") {
    body.errors.appliesToLevel = "invalid";
  }

  const next: Omit<FieldDefinition, "id"> = {
    entity,
    key: current?.key ?? keyFromLabel(label, new Set(siblings.map((field) => field.key))),
    label,
    type,
    options,
    optionsSource,
    appliesToLevel,
    required: body.bool("required", current?.required ?? false),
    showInStudentDetails: body.bool("showInStudentDetails", current?.showInStudentDetails ?? true),
    section: body.text("section", current?.section ?? "", { max: 120 }),
    translations: body.has("translations")
      ? readTranslations(body.raw("translations"), body.errors)
      : (current?.translations ?? {}),
    sortOrder: body.int("sortOrder", current?.sortOrder ?? Math.max(0, ...siblings.map((f) => f.sortOrder)) + 10),
    isArchived: body.bool("isArchived", current?.isArchived ?? false),
  };
  body.done();
  return next;
}

/** Identifies the image from its content, ignoring the type the browser claims. */
export function detectImage(bytes: Buffer): string {
  if (bytes.length > 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return "image/png";
  }
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  if (bytes.length > 12 && bytes.toString("latin1", 0, 4) === "RIFF" && bytes.toString("latin1", 8, 12) === "WEBP") {
    return "image/webp";
  }
  return "";
}

export function readLogo(bytes: Buffer | undefined) {
  if (!bytes?.length) throw invalid({ logo: "required" });
  if (bytes.length > MAX_LOGO_BYTES) throw invalid({ logo: "image_size" });
  const mimeType = detectImage(bytes);
  if (!mimeType) throw invalid({ logo: "image_type" });
  return { mimeType, bytes };
}
