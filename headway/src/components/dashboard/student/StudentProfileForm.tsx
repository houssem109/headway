"use client";

import { FormEvent, useEffect, useState } from "react";
import { useLanguage } from "@/components/language/LanguageProvider";
import DynamicForm from "@/components/forms/DynamicForm";
import { api, ApiError, type AuthUser } from "@/lib/api";
import { phoneCountryKey, type FormDefinition, type StoredFile } from "@/lib/forms";

function valuesFromUser(form: FormDefinition, user: AuthUser) {
  const values: Record<string, string> = {};
  let country = "TN";

  for (const field of form.fields) {
    const current = user.extra[field.key];
    values[field.key] = typeof current === "string" ? current : "";
    if (field.type === "country" && values[field.key]) {
      country = values[field.key];
    }
  }

  for (const field of form.fields) {
    if (field.type === "country" && !values[field.key]) {
      values[field.key] = "TN";
    }
    if (field.type === "phone") {
      const countryKey = phoneCountryKey(field.key);
      const current = user.extra[countryKey];
      values[countryKey] = typeof current === "string" && current ? current : country;
    }
  }

  return values;
}

export default function StudentProfileForm({
  user,
  onSaved,
  showEmail = false,
  formPath = "/student/profile-form",
  savePath = "/student/profile",
}: {
  user: AuthUser;
  onSaved: (user: AuthUser) => void;
  showEmail?: boolean;
  formPath?: string;
  savePath?: string;
}) {
  const { dictionary } = useLanguage();
  const copy = dictionary.dashboard.profileForm;
  const [form, setForm] = useState<FormDefinition | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [files, setFiles] = useState<StoredFile[]>([]);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    api<{ form: FormDefinition; files?: StoredFile[] }>(formPath)
      .then((result) => {
        setForm(result.form);
        setValues(valuesFromUser(result.form, user));
        setFiles(result.files || []);
      })
      .catch((caught) => {
        const code = caught instanceof ApiError ? caught.code : "REQUEST_FAILED";
        setError(
          dictionary.dashboard.errors[code as keyof typeof dictionary.dashboard.errors] ||
            copy.errors.VALIDATION,
        );
      });
  }, [copy.errors.VALIDATION, dictionary.dashboard.errors, formPath, user]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    setStatus("");

    try {
      const result = await api<{ user: AuthUser }>(savePath, {
        method: "PATCH",
        body: JSON.stringify(values),
      });
      onSaved(result.user);
      setStatus(copy.saved);
    } catch (caught) {
      const code = caught instanceof ApiError ? caught.code : "REQUEST_FAILED";
      setError(
        dictionary.dashboard.errors[code as keyof typeof dictionary.dashboard.errors] ||
          copy.errors.VALIDATION,
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="mt-6" onSubmit={onSubmit}>
      {showEmail ? (
        <label className="mb-4 block text-sm font-semibold text-ink">
          {copy.email}
          <input
            type="email"
            value={user.email}
            disabled
            readOnly
            className="mt-2 w-full cursor-not-allowed rounded-[8px] border border-line bg-surface-muted px-3 py-2.5 text-sm font-normal text-muted outline-none"
            autoComplete="email"
          />
        </label>
      ) : null}

      {form ? (
        <DynamicForm
          fields={form.fields}
          values={values}
          onChange={setValues}
          formId="profile"
          files={files}
          onFilesChange={setFiles}
        />
      ) : null}

      <div className="mt-5">
        {error ? <p className="mb-3 text-sm text-ink">{error}</p> : null}
        {status ? <p className="mb-3 text-sm text-highlight">{status}</p> : null}
        <button
          type="submit"
          disabled={pending || !form}
          className="rounded-[9px] bg-primary px-4 py-2.5 text-sm font-semibold text-on-primary transition hover:bg-primary-hover disabled:opacity-70"
        >
          {pending ? copy.saving : copy.save}
        </button>
      </div>
    </form>
  );
}
