import type { Locale } from "@/locales";

export type Country = {
  code: string;
  dial: string;
  names: Record<Locale, string>;
};

export const countries: Country[] = [
  { code: "TN", dial: "+216", names: { en: "Tunisia", fr: "Tunisie", ar: "تونس" } },
  { code: "DZ", dial: "+213", names: { en: "Algeria", fr: "Algérie", ar: "الجزائر" } },
  { code: "MA", dial: "+212", names: { en: "Morocco", fr: "Maroc", ar: "المغرب" } },
  { code: "LY", dial: "+218", names: { en: "Libya", fr: "Libye", ar: "ليبيا" } },
  { code: "MR", dial: "+222", names: { en: "Mauritania", fr: "Mauritanie", ar: "موريتانيا" } },
  { code: "EG", dial: "+20", names: { en: "Egypt", fr: "Égypte", ar: "مصر" } },
  { code: "FR", dial: "+33", names: { en: "France", fr: "France", ar: "فرنسا" } },
  { code: "DE", dial: "+49", names: { en: "Germany", fr: "Allemagne", ar: "ألمانيا" } },
  { code: "IT", dial: "+39", names: { en: "Italy", fr: "Italie", ar: "إيطاليا" } },
  { code: "BE", dial: "+32", names: { en: "Belgium", fr: "Belgique", ar: "بلجيكا" } },
  { code: "ES", dial: "+34", names: { en: "Spain", fr: "Espagne", ar: "إسبانيا" } },
  { code: "CA", dial: "+1", names: { en: "Canada", fr: "Canada", ar: "كندا" } },
  { code: "US", dial: "+1", names: { en: "United States", fr: "États-Unis", ar: "الولايات المتحدة" } },
  { code: "GB", dial: "+44", names: { en: "United Kingdom", fr: "Royaume-Uni", ar: "المملكة المتحدة" } },
  { code: "TR", dial: "+90", names: { en: "Turkey", fr: "Turquie", ar: "تركيا" } },
  { code: "SA", dial: "+966", names: { en: "Saudi Arabia", fr: "Arabie saoudite", ar: "السعودية" } },
  { code: "AE", dial: "+971", names: { en: "United Arab Emirates", fr: "Émirats arabes unis", ar: "الإمارات" } },
];

export function dialForCountry(code: string) {
  return countries.find((country) => country.code === code)?.dial ?? "+216";
}
