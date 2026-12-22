import ar from "./ar.json";
import en from "./en.json";
import fr from "./fr.json";

export const locales = ["en", "fr", "ar"] as const;

export type Locale = (typeof locales)[number];

export type Dictionary = typeof en;

export const dictionaries: Record<Locale, Dictionary> = {
  en,
  fr,
  ar,
};

export const defaultLocale: Locale = "en";

export function isLocale(value: string | undefined | null): value is Locale {
  return locales.includes(value as Locale);
}

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale];
}

export function getDirection(locale: Locale): "ltr" | "rtl" {
  return locale === "ar" ? "rtl" : "ltr";
}
