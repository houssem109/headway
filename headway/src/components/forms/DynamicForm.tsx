"use client";

import { useMemo, useState } from "react";
import { useLanguage } from "@/components/language/LanguageProvider";
import { countries, dialForCountry } from "@/lib/countries";
import { phoneCountryKey, pickText, type FormField } from "@/lib/forms";

const inputClass =
  "mt-1.5 w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-sm font-normal text-ink outline-none focus:border-highlight";

export default function DynamicForm({
  fields,
  values,
  onChange,
}: {
  fields: FormField[];
  values: Record<string, string>;
  onChange: (values: Record<string, string>) => void;
}) {
  const { locale, dictionary } = useLanguage();
  const copy = dictionary.dashboard.profileForm;
  const [phoneTouched, setPhoneTouched] = useState<Record<string, boolean>>({});

  const countryOptions = useMemo(
    () =>
      countries.map((country) => (
        <option key={country.code} value={country.code}>
          {country.names[locale]}
        </option>
      )),
    [locale],
  );

  function setValue(key: string, value: string) {
    onChange({ ...values, [key]: value });
  }

  function updateCountry(field: FormField, country: string) {
    const next = { ...values, [field.key]: country };
    for (const item of fields) {
      if (item.type !== "phone") continue;
      const countryKey = phoneCountryKey(item.key);
      if (!phoneTouched[item.key]) {
        next[countryKey] = country;
      }
    }
    onChange(next);
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 md:gap-x-4 md:gap-y-[18px]">
      {fields.map((field) => {
        const label = pickText(field.label, locale);
        const placeholder = pickText(field.placeholder, locale);
        const wide = field.type === "textarea" || field.type === "phone" || field.type === "radio";
        const requiredMark = field.required ? " *" : "";

        if (field.type === "checkbox") {
          return (
            <label key={field.id} className="flex items-center gap-3 text-xs font-semibold text-ink md:col-span-2">
              <input
                type="checkbox"
                checked={values[field.key] === "true"}
                onChange={(event) => setValue(field.key, event.target.checked ? "true" : "")}
                className="h-4 w-4"
              />
              {label}
              {requiredMark}
            </label>
          );
        }

        if (field.type === "radio") {
          return (
            <fieldset key={field.id} className="md:col-span-2">
              <legend className="text-xs font-semibold text-ink">
                {label}
                {requiredMark}
              </legend>
              <div className="mt-2 flex flex-wrap gap-3">
                {field.options.map((option) => (
                  <label
                    key={option.id}
                    className="flex items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2.5 text-sm text-ink"
                  >
                    <input
                      type="radio"
                      name={field.key}
                      required={field.required}
                      checked={values[field.key] === option.value}
                      onChange={() => setValue(field.key, option.value)}
                    />
                    {pickText(option.label, locale)}
                  </label>
                ))}
              </div>
            </fieldset>
          );
        }

        if (field.type === "phone") {
          const countryKey = phoneCountryKey(field.key);
          const phoneCountry = values[countryKey] || "TN";
          return (
            <label key={field.id} className="block text-xs font-semibold text-ink md:col-span-2">
              {label}
              {requiredMark}
              <span className="mt-2 grid grid-cols-[140px_1fr] gap-2">
                <select
                  required={field.required}
                  value={phoneCountry}
                  onChange={(event) => {
                    setPhoneTouched((current) => ({ ...current, [field.key]: true }));
                    onChange({ ...values, [countryKey]: event.target.value });
                  }}
                  className="rounded-lg border border-line bg-surface px-3 py-2.5 text-sm font-normal text-ink outline-none focus:border-highlight"
                  aria-label={copy.phoneCode}
                >
                  {countries.map((country) => (
                    <option key={country.code} value={country.code}>
                      {country.dial} {country.names[locale]}
                    </option>
                  ))}
                </select>
                <input
                  required={field.required}
                  inputMode="tel"
                  value={values[field.key] || ""}
                  onChange={(event) => setValue(field.key, event.target.value.replace(/[^\d]/g, ""))}
                  placeholder={placeholder || dialForCountry(phoneCountry)}
                  className="rounded-lg border border-line bg-surface px-3 py-2.5 text-sm font-normal text-ink outline-none focus:border-highlight"
                  autoComplete="tel-national"
                />
              </span>
            </label>
          );
        }

        return (
          <label
            key={field.id}
            className={`block text-xs font-semibold text-ink ${wide ? "md:col-span-2" : ""}`}
          >
            {label}
            {requiredMark}
            {field.type === "textarea" ? (
              <textarea
                required={field.required}
                value={values[field.key] || ""}
                onChange={(event) => setValue(field.key, event.target.value)}
                placeholder={placeholder}
                className={`${inputClass} min-h-28`}
              />
            ) : field.type === "select" || field.type === "country" ? (
              <select
                required={field.required}
                value={values[field.key] || (field.type === "country" ? "TN" : "")}
                onChange={(event) =>
                  field.type === "country"
                    ? updateCountry(field, event.target.value)
                    : setValue(field.key, event.target.value)
                }
                className={inputClass}
              >
                {field.type === "select" ? <option value="">{placeholder || label}</option> : null}
                {field.type === "country"
                  ? countryOptions
                  : field.options.map((option) => (
                      <option key={option.id} value={option.value}>
                        {pickText(option.label, locale)}
                      </option>
                    ))}
              </select>
            ) : (
              <input
                required={field.required}
                type={field.type === "number" ? "number" : field.type === "date" ? "date" : "text"}
                value={values[field.key] || ""}
                onChange={(event) => setValue(field.key, event.target.value)}
                placeholder={placeholder}
                className={inputClass}
              />
            )}
          </label>
        );
      })}
    </div>
  );
}
