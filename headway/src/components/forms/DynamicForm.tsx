"use client";

import { useMemo, useState } from "react";
import { useLanguage } from "@/components/language/LanguageProvider";
import { countries, dialForCountry } from "@/lib/countries";
import { uploadFile, ApiError } from "@/lib/api";
import {
  isFieldVisible,
  MAX_FILES_PER_FIELD,
  parseFileIds,
  phoneCountryKey,
  pickText,
  type FormField,
  type StoredFile,
} from "@/lib/forms";

const inputClass =
  "mt-2 w-full rounded-[8px] border border-line bg-surface px-3 py-2.5 text-sm font-normal text-ink outline-none focus:border-highlight";

export default function DynamicForm({
  fields,
  values,
  onChange,
  formId,
  files = [],
  onFilesChange,
}: {
  fields: FormField[];
  values: Record<string, string>;
  onChange: (values: Record<string, string>) => void;
  formId?: string;
  files?: StoredFile[];
  onFilesChange?: (files: StoredFile[]) => void;
}) {
  const { locale, dictionary } = useLanguage();
  const copy = dictionary.dashboard.profileForm;
  const formsCopy = dictionary.dashboard.forms;
  const [phoneTouched, setPhoneTouched] = useState<Record<string, boolean>>({});
  const [uploadingKey, setUploadingKey] = useState("");
  const [fileError, setFileError] = useState("");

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

  async function uploadSelectedFiles(field: FormField, incoming: File[]) {
    if (incoming.length === 0 || !formId) return;

    const currentIds = parseFileIds(values[field.key]);
    if (currentIds.length + incoming.length > MAX_FILES_PER_FIELD) {
      setFileError(formsCopy.uploadTooMany);
      return;
    }

    setUploadingKey(field.key);
    setFileError("");

    const uploaded: StoredFile[] = [];
    try {
      for (const file of incoming) {
        const body = new FormData();
        body.append("fieldKey", field.key);
        body.append("file", file);
        uploaded.push(await uploadFile<StoredFile>(`/student/forms/${formId}/files`, body));
      }
    } catch (caught) {
      const code = caught instanceof ApiError ? caught.code : "REQUEST_FAILED";
      setFileError(
        dictionary.dashboard.errors[code as keyof typeof dictionary.dashboard.errors] ||
          formsCopy.uploadFailed,
      );
    } finally {
      if (uploaded.length > 0) {
        onChange({
          ...values,
          [field.key]: [...currentIds, ...uploaded.map((item) => item.id)].join(","),
        });
        onFilesChange?.([...files, ...uploaded]);
      }
      setUploadingKey("");
    }
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {fields.map((field) => {
        if (!isFieldVisible(field, values)) {
          return null;
        }

        const label = pickText(field.label, locale);
        const placeholder = pickText(field.placeholder, locale);
        const wide =
          field.type === "textarea" ||
          field.type === "phone" ||
          field.type === "radio" ||
          field.type === "file";
        const requiredMark = field.required ? <span className="text-[#d0564a]"> *</span> : null;
        const storedFiles = parseFileIds(values[field.key])
          .map((id) => files.find((item) => item.id === id))
          .filter((item): item is StoredFile => Boolean(item));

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

        if (field.type === "file") {
          return (
            <div key={field.id} className="md:col-span-2">
              <p className="text-xs font-semibold text-ink">
                {label}
                {requiredMark}
              </p>
              <label className="mt-2 flex cursor-pointer flex-col gap-2 rounded-[8px] border border-dashed border-line bg-surface px-3 py-3 text-sm font-normal text-ink">
                <span>{uploadingKey === field.key ? formsCopy.uploading : placeholder || formsCopy.uploadAnyFile}</span>
                <input
                  type="file"
                  multiple
                  className="text-sm"
                  disabled={!formId || uploadingKey === field.key}
                  onChange={(event) => {
                    const selected = Array.from(event.target.files ?? []);
                    event.target.value = "";
                    void uploadSelectedFiles(field, selected);
                  }}
                />
              </label>
              {storedFiles.length > 0 ? (
                <ul className="mt-2 space-y-1 text-xs text-muted">
                  {storedFiles.map((stored) => (
                    <li key={stored.id}>
                      {formsCopy.uploadedFile.replace("{name}", stored.fileName)}{" "}
                      <a
                        href={`/backend/student/files/${stored.id}`}
                        className="font-semibold text-primary"
                      >
                        {formsCopy.downloadFile}
                      </a>
                    </li>
                  ))}
                </ul>
              ) : null}
              {fileError ? <p className="mt-2 text-xs text-ink">{fileError}</p> : null}
            </div>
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
                    className="flex items-center gap-2 rounded-[8px] border border-line bg-surface px-3 py-2.5 text-sm text-ink"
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
                  className="rounded-[8px] border border-line bg-surface px-3 py-2.5 text-sm font-normal text-ink outline-none focus:border-highlight"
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
                  className="rounded-[8px] border border-line bg-surface px-3 py-2.5 text-sm font-normal text-ink outline-none focus:border-highlight"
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
