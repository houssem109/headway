import type { Profile } from "../types.js";
import { loadCatalog } from "../services/formService.js";
import { isFormComplete, profileValuesFromExtra } from "./forms.js";

export const COUNTRY_DIAL_CODES: Record<string, string> = {
  TN: "+216",
  DZ: "+213",
  MA: "+212",
  LY: "+218",
  MR: "+222",
  EG: "+20",
  FR: "+33",
  DE: "+49",
  IT: "+39",
  BE: "+32",
  ES: "+34",
  CA: "+1",
  US: "+1",
  GB: "+44",
  TR: "+90",
  SA: "+966",
  AE: "+971",
};

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const PHONE_PATTERN = /^\d{6,15}$/;

export type StudentProfileInput = {
  firstName: string;
  lastName: string;
  birthDate: string;
  country: string;
  phoneCountry: string;
  phone: string;
};

function readExtraString(extra: Record<string, unknown> | null, key: string): string {
  const value = extra?.[key];
  return typeof value === "string" ? value.trim() : "";
}

export function isLegacyProfileComplete(profile: Profile): boolean {
  if (profile.role === "admin") {
    return true;
  }

  const extra = profile.extra ?? {};
  return Boolean(
    readExtraString(extra, "firstName") &&
      readExtraString(extra, "lastName") &&
      readExtraString(extra, "birthDate") &&
      readExtraString(extra, "country") &&
      readExtraString(extra, "phoneCountry") &&
      readExtraString(extra, "phone"),
  );
}

export async function isProfileComplete(profile: Profile): Promise<boolean> {
  if (profile.role === "admin") {
    return true;
  }

  try {
    const catalog = await loadCatalog();
    const values = profileValuesFromExtra(catalog.profile, profile.extra);
    if (catalog.profile.fields.every((field) => !field.required)) {
      return true;
    }
    return isFormComplete(catalog.profile, values);
  } catch {
    return isLegacyProfileComplete(profile);
  }
}

export function readStudentProfile(body: unknown): StudentProfileInput | null {
  if (!body || typeof body !== "object") {
    return null;
  }

  const input = body as Record<string, unknown>;
  const firstName = typeof input.firstName === "string" ? input.firstName.trim() : "";
  const lastName = typeof input.lastName === "string" ? input.lastName.trim() : "";
  const birthDate = typeof input.birthDate === "string" ? input.birthDate.trim() : "";
  const country = typeof input.country === "string" ? input.country.trim().toUpperCase() : "";
  const phoneCountry =
    typeof input.phoneCountry === "string" ? input.phoneCountry.trim().toUpperCase() : "";
  const phone = typeof input.phone === "string" ? input.phone.replace(/\s+/g, "") : "";

  if (
    !firstName ||
    firstName.length > 80 ||
    !lastName ||
    lastName.length > 80 ||
    !DATE_PATTERN.test(birthDate) ||
    !COUNTRY_DIAL_CODES[country] ||
    !COUNTRY_DIAL_CODES[phoneCountry] ||
    !PHONE_PATTERN.test(phone)
  ) {
    return null;
  }

  const parsed = new Date(`${birthDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== birthDate) {
    return null;
  }

  const today = new Date();
  const min = new Date("1940-01-01T00:00:00Z");
  if (parsed > today || parsed < min) {
    return null;
  }

  return { firstName, lastName, birthDate, country, phoneCountry, phone };
}
