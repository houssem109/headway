"use client";

import { useState, type ReactNode } from "react";
import { UniversityLogo, useCatalogCopy } from "@/components/catalog/shared";
import { api, ApiError, uploadFile } from "@/lib/api";
import { adminLogoSrc, fieldsFor, type AdminField, type AdminUniversity } from "@/lib/catalog";
import { Check, CustomFields, Field, FieldError, button, changedExtra, errorsOf, inputClass, send, type Draft, type Errors } from "./ui";

const LOGO_TYPES = ["image/png", "image/jpeg", "image/webp"];

export const activeOnly = (fields: AdminField[]) => fields.filter((field) => !field.isArchived);

export function useUniversityForm(fields: AdminField[], university: AdminUniversity | null) {
  const custom = fieldsFor(activeOnly(fields), "university");
  const [form, setForm] = useState({
    name: university?.name ?? "",
    state: university?.state ?? "",
    city: university?.city ?? "",
    website: university?.website ?? "",
    logoIsOfficial: university?.logoIsOfficial ?? false,
    isPublished: university?.isPublished ?? true,
    sortOrder: String(university?.sortOrder ?? ""),
  });
  const [draft, setDraft] = useState<Draft>(university?.extra ?? {});
  const [file, setFile] = useState<File | null>(null);

  async function submit(): Promise<AdminUniversity & { logoError?: string }> {
    const body = {
      ...form,
      website: form.website.trim() || null,
      sortOrder: form.sortOrder === "" ? undefined : Number(form.sortOrder),
      extra: changedExtra(custom, draft, university?.extra ?? {}),
    };
    if (university) return send<AdminUniversity>("PATCH", `/universities/${university.id}`, body);
    if (file && !LOGO_TYPES.includes(file.type)) throw new ApiError("VALIDATION", 400, undefined, undefined, { logo: "image_type" });
    if (file && file.size > 2 * 1024 * 1024) throw new ApiError("VALIDATION", 400, undefined, undefined, { logo: "image_size" });
    const created = await send<AdminUniversity>("POST", "/universities", body);
    if (file) {
      const data = new FormData();
      data.append("file", file);
      try {
        await uploadFile(`/admin/catalog/universities/${created.id}/logo`, data);
      } catch (caught) {
        return { ...created, logoError: errorsOf(caught).logo ?? "invalid" };
      }
    }
    return created;
  }

  return { custom, form, setForm, draft, setDraft, file, setFile, submit };
}

type FormState = ReturnType<typeof useUniversityForm>;

export function UniversityFields({ state, errors, logo }: { state: FormState; errors: Errors; logo?: ReactNode }) {
  const { copy } = useCatalogCopy();
  const t = copy.admin;
  const { form, setForm } = state;
  const text = (key: "name" | "state" | "city" | "website", label: string, wide = false) => (
    <Field label={label} error={errors[key]} required={key === "name"} wide={wide}>
      <input
        className={inputClass}
        dir={key === "website" ? "ltr" : "auto"}
        placeholder={key === "website" ? "https://" : undefined}
        aria-invalid={Boolean(errors[key])}
        value={form[key]}
        onChange={(e) => setForm({ ...form, [key]: e.target.value })}
      />
    </Field>
  );

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        {text("name", t.name, true)}
        {text("state", t.state)}
        {text("city", t.city)}
        {text("website", t.website)}
        <Field label={t.sortOrder} error={errors.sortOrder}>
          <input className={inputClass} type="number" step="1" value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: e.target.value })} />
        </Field>
        {logo ?? (
          <Field label={t.logo} hint={t.logoHint} error={errors.logo} wide>
            <input className={inputClass} type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => state.setFile(e.target.files?.[0] ?? null)} />
          </Field>
        )}
        <Check label={t.logoOfficial} checked={form.logoIsOfficial} onChange={(v) => setForm({ ...form, logoIsOfficial: v })} />
        <Check label={t.visible} checked={form.isPublished} onChange={(v) => setForm({ ...form, isPublished: v })} />
      </div>
      <CustomFields fields={state.custom} draft={state.draft} errors={errors} onChange={state.setDraft} />
    </>
  );
}

export function LogoEditor({ university, initialError, onChange, onSaved }: {
  university: AdminUniversity;
  initialError: string;
  onChange: (logo: string | null) => void;
  onSaved: () => void;
}) {
  const { copy, errorText } = useCatalogCopy();
  const t = copy.admin;
  const [error, setError] = useState(initialError);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const path = `/admin/catalog/universities/${university.id}/logo`;

  async function apply(work: () => Promise<{ logo: string | null }>) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      onChange((await work()).logo);
      onSaved();
    } catch (caught) {
      const code = errorsOf(caught).logo;
      if (code) setError(code);
      else setMessage(errorText(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="sm:col-span-2">
      <p className="text-sm font-semibold text-ink">{t.logo}</p>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <UniversityLogo name={university.name} src={adminLogoSrc(university)} />
        <label className={`${button} cursor-pointer focus-within:outline-2`}>
          {university.logo ? t.replaceLogo : t.uploadLogo}
          <input
            type="file"
            className="sr-only"
            accept="image/png,image/jpeg,image/webp"
            disabled={busy}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              const data = new FormData();
              data.append("file", file);
              void apply(() => uploadFile(path, data));
            }}
          />
        </label>
        {university.logo ? (
          <button type="button" className={button} disabled={busy} onClick={() => apply(() => api(path, { method: "DELETE" }))}>
            {t.removeLogo}
          </button>
        ) : null}
        <span className="text-xs text-muted">{t.logoHint}</span>
      </div>
      <FieldError code={error} />
      {message ? <span role="alert" className="mt-1 block text-xs text-[#d0564a]">{message}</span> : null}
    </div>
  );
}
