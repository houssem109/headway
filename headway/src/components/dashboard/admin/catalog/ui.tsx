"use client";

import { ArrowDown, ArrowUp, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useId, useState, type ReactNode } from "react";
import "@/components/catalog/catalog.css";
import { Modal, useCatalogCopy } from "@/components/catalog/shared";
import { api, ApiError } from "@/lib/api";
import {
  fieldLabel, groupBySection, sectionLabel,
  type AdminField, type Extra, type FieldValue,
} from "@/lib/catalog";

export const inputClass =
  "mt-1.5 block min-h-11 w-full rounded-[10px] border border-line bg-page px-3 py-2 text-sm text-ink outline-none focus:border-primary disabled:opacity-60 aria-[invalid=true]:border-[#c0453a]";
export const primaryButton =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-[10px] bg-primary px-4 text-sm font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-50";
export const button =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-[10px] border border-line bg-surface px-3 text-sm font-semibold text-ink hover:bg-chip disabled:opacity-40";
export const dangerButton =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-[10px] bg-[#b3372c] px-4 text-sm font-semibold text-white disabled:opacity-50";
export const card = "rounded-[20px] border border-line bg-surface p-5";

export function send<T>(method: string, path: string, body?: unknown) {
  return api<T>(`/admin/catalog${path}`, {
    method,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

export function get<T>(path: string) {
  return api<T>(`/admin/catalog${path}`);
}

export type Errors = Record<string, string>;
export const errorsOf = (error: unknown): Errors => (error instanceof ApiError ? error.fields : {});

/** Loads data for an admin page and exposes a reload. */
export function useLoad<T>(loader: () => Promise<T>) {
  const { errorText } = useCatalogCopy();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");

  const reload = useCallback(
    () =>
      loader().then(
        (result) => {
          setData(result);
          setError("");
        },
        (caught) => setError(errorText(caught)),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [loader],
  );

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, setData, error, reload };
}

type Notice = { ok: boolean; text: string } | null;

export function useActions() {
  const { errorText } = useCatalogCopy();
  const [notice, setNotice] = useState<Notice>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  async function run(work: () => Promise<unknown>, success: string) {
    setBusy(true);
    try {
      await work();
      setNotice({ ok: true, text: success });
      return true;
    } catch (caught) {
      setNotice({ ok: false, text: errorText(caught) });
      return false;
    } finally {
      setBusy(false);
    }
  }

  const banner = notice ? (
    <div
      role={notice.ok ? "status" : "alert"}
      className={`fixed end-4 bottom-4 z-50 max-w-sm rounded-[12px] px-4 py-3 text-sm font-semibold text-white shadow-lg ${
        notice.ok ? "bg-[#214e3b]" : "bg-[#b3372c]"
      }`}
    >
      {notice.text}
    </div>
  ) : null;

  return { run, busy, banner, notify: (text: string) => setNotice({ ok: true, text }) };
}

export function AdminPage({ title, text, action, children }: { title: string; text: string; action?: ReactNode; children: ReactNode }) {
  const { copy } = useCatalogCopy();
  const pathname = usePathname();
  const tabs = [
    { href: "/admin/universities", label: copy.admin.tabUniversities },
    { href: "/admin/universities/fields", label: copy.admin.tabFields },
    { href: "/admin/universities/tests", label: copy.admin.tabTests },
  ];
  return (
    <div className="mx-auto max-w-6xl">
      <p className="text-xs font-semibold tracking-[0.18em] text-highlight uppercase">{copy.admin.eyebrow}</p>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-3xl font-bold break-words text-ink">{title}</h1>
          <p className="mt-2 text-sm leading-6 text-muted">{text}</p>
        </div>
        {action}
      </div>
      <nav className="mt-5 flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={pathname === tab.href ? "page" : undefined}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${
              pathname === tab.href ? "bg-primary text-on-primary" : "border border-line bg-surface text-ink hover:bg-chip"
            }`}
          >
            {tab.label}
          </Link>
        ))}
      </nav>
      <div className="mt-6">{children}</div>
    </div>
  );
}

export function LoadState({ error, onRetry }: { error: string; onRetry: () => void }) {
  const { copy } = useCatalogCopy();
  if (!error) return <p className="py-10 text-center text-sm text-muted">{copy.loading}</p>;
  return (
    <div role="alert" className={`${card} flex flex-wrap items-center justify-between gap-3 text-sm text-ink`}>
      {error}
      <button type="button" className={button} onClick={onRetry}>{copy.retry}</button>
    </div>
  );
}

export function FieldError({ code }: { code?: string }) {
  const { fieldError } = useCatalogCopy();
  return code ? <span className="mt-1 block text-xs font-medium text-[#d0564a]">{fieldError(code)}</span> : null;
}

export function Field({ label, error, required, hint, wide, children }: {
  label: string; error?: string; required?: boolean; hint?: string; wide?: boolean; children: ReactNode;
}) {
  return (
    <label className={`block text-sm font-semibold text-ink ${wide ? "sm:col-span-2" : ""}`}>
      {label}
      {required ? <span className="text-[#d0564a]"> *</span> : null}
      {children}
      {hint ? <span className="mt-1 block text-xs font-normal text-muted">{hint}</span> : null}
      <FieldError code={error} />
    </label>
  );
}

export function Check({ label, checked, onChange, hint }: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <label className="flex items-start gap-2.5 text-sm text-ink">
      <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#2f6b49]" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>
        <span className="font-semibold">{label}</span>
        {hint ? <span className="block text-xs text-muted">{hint}</span> : null}
      </span>
    </label>
  );
}

export type Draft = Record<string, FieldValue | "">;

/** Sends only changed values, so untouched stored values are never re-validated. */
export function changedExtra(fields: AdminField[], draft: Draft, original: Extra) {
  const out: Record<string, FieldValue | null> = {};
  for (const field of fields) {
    const value = draft[field.key] ?? "";
    const before = original[field.key] ?? "";
    if (JSON.stringify(value) === JSON.stringify(before)) continue;
    const empty = value === "" || (Array.isArray(value) && !value.length);
    out[field.key] = empty ? null : field.type === "number" && !Number.isNaN(Number(value)) ? Number(value) : value;
  }
  return out;
}

function CustomInput({ field, value, error, onChange }: {
  field: AdminField; value: FieldValue | ""; error?: string; onChange: (v: FieldValue | "") => void;
}) {
  const { locale, copy } = useCatalogCopy();
  const id = useId();
  const label = fieldLabel(field, locale);
  const common = { id, className: inputClass, "aria-invalid": Boolean(error), "aria-required": field.required };
  const text = typeof value === "string" || typeof value === "number" ? String(value) : "";
  let input: ReactNode;

  switch (field.type) {
    case "long_text":
      input = <textarea {...common} rows={3} dir="auto" value={text} onChange={(e) => onChange(e.target.value)} />;
      break;
    case "number":
      input = <input {...common} type="number" step="any" value={text} onChange={(e) => onChange(e.target.value === "" ? "" : Number(e.target.value))} />;
      break;
    case "url":
      input = <input {...common} type="text" inputMode="url" dir="ltr" placeholder="https://" value={text} onChange={(e) => onChange(e.target.value.trim())} />;
      break;
    case "date":
      input = <input {...common} type="date" value={text} onChange={(e) => onChange(e.target.value)} />;
      break;
    case "boolean":
      input = (
        <select {...common} value={typeof value === "boolean" ? String(value) : ""} onChange={(e) => onChange(e.target.value === "" ? "" : e.target.value === "true")}>
          <option value="">—</option>
          <option value="true">{copy.yes}</option>
          <option value="false">{copy.no}</option>
        </select>
      );
      break;
    case "select":
      input = (
        <select {...common} value={text} onChange={(e) => onChange(e.target.value)}>
          <option value="">—</option>
          {text && !field.options.includes(text) ? <option value={text}>{text}</option> : null}
          {field.options.map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
      );
      break;
    case "multi_select": {
      const chosen = Array.isArray(value) ? value : [];
      const all = [...field.options, ...chosen.filter((o) => !field.options.includes(o))];
      return (
        <fieldset className="sm:col-span-2">
          <legend className="text-sm font-semibold text-ink">
            {label}
            {field.required ? <span className="text-[#d0564a]"> *</span> : null}
          </legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {all.map((option) => {
              const on = chosen.includes(option);
              return (
                <label key={option} className={`flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-sm ${on ? "border-primary bg-surface-muted" : "border-line"}`}>
                  <input type="checkbox" className="accent-[#2f6b49]" checked={on} onChange={() => onChange(on ? chosen.filter((o) => o !== option) : [...chosen, option])} />
                  {option}
                </label>
              );
            })}
          </div>
          <FieldError code={error} />
        </fieldset>
      );
    }
    default:
      input = <input {...common} type="text" dir="auto" value={text} onChange={(e) => onChange(e.target.value)} />;
  }

  return (
    <div className={field.type === "long_text" ? "sm:col-span-2" : ""}>
      <label htmlFor={id} className="text-sm font-semibold text-ink">
        {label}
        {field.required ? <span className="text-[#d0564a]"> *</span> : null}
      </label>
      {input}
      <FieldError code={error} />
    </div>
  );
}

export function CustomFields({ fields, draft, errors, onChange }: {
  fields: AdminField[]; draft: Draft; errors: Errors; onChange: (draft: Draft) => void;
}) {
  const { locale, copy } = useCatalogCopy();
  return groupBySection(fields).map((group) => (
    <fieldset key={group.section} className="mt-6 border-t border-line pt-5">
      <legend className="float-start mb-3 w-full text-xs font-bold tracking-[0.12em] text-muted uppercase">
        {sectionLabel(group.fields[0]!, locale) || copy.admin.otherFields}
      </legend>
      <div className="clear-both grid gap-4 sm:grid-cols-2">
        {group.fields.map((field) => (
          <CustomInput
            key={field.key}
            field={field}
            value={draft[field.key] ?? ""}
            error={errors[`extra.${field.key}`]}
            onChange={(value) => onChange({ ...draft, [field.key]: value })}
          />
        ))}
      </div>
    </fieldset>
  ));
}

/** Wraps a save handler with busy state and validation errors. */
export function useSaver() {
  const { errorText } = useCatalogCopy();
  const [errors, setErrors] = useState<Errors>({});
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  async function save(work: () => Promise<unknown>) {
    setSaving(true);
    setErrors({});
    setMessage("");
    try {
      await work();
    } catch (caught) {
      const fields = errorsOf(caught);
      setErrors(fields);
      setMessage(Object.keys(fields).length ? errorText(new ApiError("VALIDATION", 400)) : errorText(caught));
    } finally {
      setSaving(false);
    }
  }
  return { errors, message, saving, save };
}

export function FormMessage({ message }: { message: string }) {
  return message ? (
    <p role="alert" className="rounded-[10px] bg-[#b3372c]/10 px-3 py-2 text-sm font-medium text-[#d0564a]">{message}</p>
  ) : null;
}

export function FormDialog({ title, onClose, onSubmit, saving, message, children }: {
  title: string; onClose: () => void; onSubmit: () => void; saving: boolean; message: string; children: ReactNode;
}) {
  const { copy } = useCatalogCopy();
  return (
    <Modal label={title} onClose={onClose} className="m-auto max-h-[90dvh] w-[min(760px,calc(100%-24px))] max-w-none overflow-hidden rounded-[20px] border border-line bg-surface p-0 text-ink backdrop:bg-[#10241db3]">
      <form
        noValidate
        className="flex max-h-[90dvh] flex-col"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
      >
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
          <h2 className="text-lg font-bold">{title}</h2>
          <button type="button" aria-label={copy.close} onClick={onClose} className="rounded-full p-1.5 hover:bg-chip"><X size={18} /></button>
        </div>
        <div className="overflow-y-auto px-5 py-5">{children}</div>
        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-line px-5 py-4">
          <div className="me-auto"><FormMessage message={message} /></div>
          <button type="button" className={button} onClick={onClose}>{copy.admin.cancel}</button>
          <button type="submit" className={primaryButton} disabled={saving}>{saving ? copy.admin.saving : copy.admin.save}</button>
        </div>
      </form>
    </Modal>
  );
}

export type Confirmation = { title: string; text: string; onConfirm: () => Promise<unknown> };

export function ConfirmDialog({ confirmation, onClose }: { confirmation: Confirmation | null; onClose: () => void }) {
  const { copy } = useCatalogCopy();
  const [busy, setBusy] = useState(false);
  if (!confirmation) return null;
  return (
    <Modal label={confirmation.title} onClose={onClose} className="m-auto w-[min(440px,calc(100%-24px))] rounded-[20px] border border-line bg-surface p-0 text-ink backdrop:bg-[#10241db3]">
      <div className="p-6">
        <h2 className="text-lg font-bold break-words">{confirmation.title}</h2>
        <p className="mt-2 text-sm leading-6 text-muted">{confirmation.text}</p>
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" className={button} onClick={onClose}>{copy.admin.cancel}</button>
          <button
            type="button"
            className={dangerButton}
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await confirmation.onConfirm();
              setBusy(false);
              onClose();
            }}
          >
            {copy.admin.delete}
          </button>
        </div>
      </div>
    </Modal>
  );
}

export function StatusBadge({ published }: { published: boolean }) {
  const { copy } = useCatalogCopy();
  return (
    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${published ? "bg-[#d8ee91] text-[#173b2d]" : "bg-chip text-muted"}`}>
      {published ? copy.admin.published : copy.admin.draft}
    </span>
  );
}

export function IconButton({ label, onClick, disabled, danger, children }: {
  label: string; onClick: () => void; disabled?: boolean; danger?: boolean; children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={`grid h-9 w-9 shrink-0 place-items-center rounded-[9px] border border-line hover:bg-chip disabled:opacity-30 ${danger ? "text-[#d0564a]" : "text-ink"}`}
    >
      {children}
    </button>
  );
}

export function MoveButtons({ onMove, first, last, disabled }: { onMove: (step: number) => void; first: boolean; last: boolean; disabled?: boolean }) {
  const { copy } = useCatalogCopy();
  return (
    <>
      <IconButton label={copy.admin.moveUp} disabled={disabled || first} onClick={() => onMove(-1)}><ArrowUp size={15} /></IconButton>
      <IconButton label={copy.admin.moveDown} disabled={disabled || last} onClick={() => onMove(1)}><ArrowDown size={15} /></IconButton>
    </>
  );
}

/** Swaps two ids inside the full ordering. */
export function swap(ids: string[], a: string, b: string | undefined) {
  if (!b) return ids;
  return ids.map((id) => (id === a ? b : id === b ? a : id));
}

export function Pager({ page, pages, onPage }: { page: number; pages: number; onPage: (page: number) => void }) {
  const { copy } = useCatalogCopy();
  if (pages <= 1) return null;
  return (
    <div className="mt-4 flex items-center justify-between gap-3 text-sm text-muted">
      <button type="button" className={button} disabled={page === 0} onClick={() => onPage(page - 1)}>{copy.previous}</button>
      <span>{copy.page} {page + 1} / {pages}</span>
      <button type="button" className={button} disabled={page >= pages - 1} onClick={() => onPage(page + 1)}>{copy.next}</button>
    </div>
  );
}
