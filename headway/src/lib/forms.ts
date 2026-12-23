import type { Locale } from "@/locales";

export type LocalizedText = {
  en: string;
  fr: string;
  ar: string;
};

export type FieldType =
  | "text"
  | "textarea"
  | "number"
  | "date"
  | "select"
  | "radio"
  | "checkbox"
  | "country"
  | "phone";

export type FormOption = {
  id: string;
  value: string;
  label: LocalizedText;
};

export type FormField = {
  id: string;
  key: string;
  type: FieldType;
  required: boolean;
  label: LocalizedText;
  placeholder: LocalizedText;
  options: FormOption[];
};

export type FormDefinition = {
  id: string;
  title: LocalizedText;
  description: LocalizedText;
  fields: FormField[];
};

export type FormCatalog = {
  profile: FormDefinition;
  steps: FormDefinition[];
};

export type StudentStepSummary = {
  id: string;
  index: number;
  title: LocalizedText;
  complete: boolean;
  unlocked: boolean;
};

export const FIELD_TYPES: FieldType[] = [
  "text",
  "textarea",
  "number",
  "date",
  "select",
  "radio",
  "checkbox",
  "country",
  "phone",
];

export function emptyText(): LocalizedText {
  return { en: "", fr: "", ar: "" };
}

export function pickText(value: LocalizedText | undefined, locale: Locale) {
  if (!value) return "";
  return value[locale] || value.fr || value.en || value.ar || "";
}

export function phoneCountryKey(key: string) {
  return key === "phone" ? "phoneCountry" : `${key}Country`;
}

export function newId(prefix: string) {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export function slugKey(label: string) {
  const cleaned = label
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .map((part, index) =>
      index === 0 ? part.toLowerCase() : part.charAt(0).toUpperCase() + part.slice(1).toLowerCase(),
    )
    .join("");

  return /^[a-zA-Z]/.test(cleaned) ? cleaned.slice(0, 40) : `field${Date.now().toString().slice(-6)}`;
}
