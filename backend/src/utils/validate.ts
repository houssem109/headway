import type { SectionData } from "../types.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FIELD_KEY_PATTERN = /^[a-zA-Z][a-zA-Z0-9_]{0,40}$/;

export function readString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function isValidEmail(email: string): boolean {
  return EMAIL_PATTERN.test(email);
}

export function readSectionData(value: unknown): SectionData | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  const entries = Object.entries(value);
  if (entries.length > 40) {
    return null;
  }

  const data: SectionData = {};

  for (const [key, entry] of entries) {
    if (!FIELD_KEY_PATTERN.test(key) || typeof entry !== "string" || entry.length > 500) {
      return null;
    }

    data[key] = entry.trim();
  }

  return data;
}
