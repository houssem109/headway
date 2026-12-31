"use client";

import { Archive, ArchiveRestore, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useCatalogCopy } from "@/components/catalog/shared";
import {
  ENTITIES, FIELD_TYPES, LEVELS, fieldLabel, fill, groupBySection, sectionLabel,
  type AdminField, type Entity, type FieldType, type Lang, type Translations,
} from "@/lib/catalog";
import {
  AdminPage, Check, ConfirmDialog, Field, FormDialog, IconButton, LoadState, MoveButtons,
  card, get, inputClass, primaryButton, send, swap, useActions, useLoad, useSaver, type Confirmation,
} from "./ui";

const LANGS: [Lang, string][] = [["fr", "Français"], ["en", "English"], ["ar", "العربية"]];
const load = async () => (await get<{ fields: AdminField[] }>("/fields")).fields;

function FieldDialog({ entity, field, siblings, onClose, onSaved }: {
  entity: Entity; field: AdminField | null; siblings: AdminField[]; onClose: () => void; onSaved: () => void;
}) {
  const { copy } = useCatalogCopy();
  const t = copy.admin;
  const saver = useSaver();
  const [form, setForm] = useState({
    label: field?.label ?? "",
    type: (field?.type ?? "text") as FieldType,
    options: (field?.options ?? []).join("\n"),
    appliesToLevel: field?.appliesToLevel ?? "both",
    required: field?.required ?? false,
    showInStudentDetails: field?.showInStudentDetails ?? true,
    section: field?.section ?? "",
  });
  const [translations, setTranslations] = useState<Translations>(field?.translations ?? {});
  const sections = [...new Set(siblings.map((f) => f.section).filter(Boolean))];
  const isChoice = form.type === "select" || form.type === "multi_select";
  const fromTests = field?.optionsSource === "tests";

  function setSection(section: string) {
    setForm({ ...form, section });
    const known = siblings.find((f) => f.section === section.trim() && f.section);
    if (known) setTranslations({ ...translations, section: known.translations.section ?? {} });
    else if (sections.includes(form.section.trim())) setTranslations({ ...translations, section: {} });
  }

  const submit = () =>
    saver.save(async () => {
      const body = {
        label: form.label,
        appliesToLevel: form.appliesToLevel,
        required: form.required,
        showInStudentDetails: form.showInStudentDetails,
        section: form.section,
        translations,
        ...(isChoice && !fromTests ? { options: form.options.split("\n").map((o) => o.trim()).filter(Boolean) } : {}),
      };
      if (field) await send("PATCH", `/fields/${field.id}`, body);
      else await send("POST", "/fields", { ...body, entity, type: form.type });
      onSaved();
    });

  return (
    <FormDialog title={field ? t.editField : t.addField} onClose={onClose} onSubmit={submit} saving={saver.saving} message={saver.message}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t.label} error={saver.errors.label} required wide hint={field ? `${t.key}: ${field.key}` : t.keyHint}>
          <input className={inputClass} dir="auto" aria-invalid={Boolean(saver.errors.label)} value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} />
        </Field>
        <Field label={t.type} error={saver.errors.type}>
          <select className={inputClass} disabled={Boolean(field)} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as FieldType })}>
            {FIELD_TYPES.map((type) => <option key={type} value={type}>{t[`type_${type}`]}</option>)}
          </select>
        </Field>
        {entity === "program" ? (
          <Field label={t.appliesTo} error={saver.errors.appliesToLevel}>
            <select className={inputClass} value={form.appliesToLevel} onChange={(e) => setForm({ ...form, appliesToLevel: e.target.value as AdminField["appliesToLevel"] })}>
              <option value="both">{t.both}</option>
              {LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
          </Field>
        ) : null}
        {fromTests ? <p className="text-sm text-muted sm:col-span-2">{t.optionsFromTests}</p> : null}
        {isChoice && !fromTests ? (
          <Field label={t.options} error={saver.errors.options} required wide>
            <textarea className={inputClass} rows={4} aria-invalid={Boolean(saver.errors.options)} value={form.options} onChange={(e) => setForm({ ...form, options: e.target.value })} />
          </Field>
        ) : null}
        <Field label={t.section} error={saver.errors.section} wide>
          <input className={inputClass} dir="auto" list="catalog-sections" value={form.section} onChange={(e) => setSection(e.target.value)} />
          <datalist id="catalog-sections">{sections.map((s) => <option key={s} value={s} />)}</datalist>
        </Field>
        <Check label={t.required} hint={t.requiredHint} checked={form.required} onChange={(v) => setForm({ ...form, required: v })} />
        <Check label={t.showInDetails} checked={form.showInStudentDetails} onChange={(v) => setForm({ ...form, showInStudentDetails: v })} />
      </div>

      <details className="mt-5 rounded-[12px] border border-line p-4" open={Boolean(saver.errors.translations) || undefined}>
        <summary className="cursor-pointer text-sm font-semibold">{t.translations}</summary>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {LANGS.map(([lang, name]) =>
            (["label", "section"] as const).map((part) => (
              <Field key={`${lang}-${part}`} label={`${t[part]} · ${name}`} error={saver.errors.translations}>
                <input
                  className={inputClass}
                  dir={lang === "ar" ? "rtl" : "ltr"}
                  value={translations[part]?.[lang] ?? ""}
                  onChange={(e) => setTranslations({ ...translations, [part]: { ...translations[part], [lang]: e.target.value } })}
                />
              </Field>
            )),
          )}
        </div>
      </details>
    </FormDialog>
  );
}

export default function AdminFields() {
  const { locale, copy } = useCatalogCopy();
  const t = copy.admin;
  const { data, error, reload } = useLoad(load);
  const actions = useActions();
  const [entity, setEntity] = useState<Entity>("program");
  const [editing, setEditing] = useState<AdminField | "new" | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);

  const siblings = (data ?? []).filter((f) => f.entity === entity).sort((a, b) => a.sortOrder - b.sortOrder);
  const active = siblings.filter((f) => !f.isArchived);
  const archived = siblings.filter((f) => f.isArchived);

  const act = (work: () => Promise<unknown>, message = t.saved) =>
    actions.run(async () => {
      await work();
      await reload();
    }, message);

  const row = (field: AdminField, group: AdminField[]) => {
    const index = group.indexOf(field);
    const tags = [
      t[`type_${field.type}`],
      field.appliesToLevel !== "both" ? field.appliesToLevel : "",
      field.required ? t.required : "",
      field.showInStudentDetails ? "" : t.hiddenFromStudents,
    ].filter(Boolean);
    return (
      <li key={field.id} className="flex flex-wrap items-center gap-3 rounded-[14px] border border-line bg-surface px-4 py-3">
        <div className="min-w-[180px] flex-1">
          <p className="font-semibold text-ink" dir="auto">{fieldLabel(field, locale)}</p>
          <p className="font-mono text-xs text-muted" dir="ltr">{field.key}</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {tags.map((tag) => <span key={tag} className="rounded-full bg-chip px-2.5 py-1 text-xs text-ink">{tag}</span>)}
        </div>
        <div className="flex gap-1.5">
          {field.isArchived ? null : (
            <MoveButtons
              first={index === 0}
              last={index === group.length - 1}
              disabled={actions.busy}
              onMove={(step) => act(() => send("PUT", "/fields/order", { entity, ids: swap(siblings.map((f) => f.id), field.id, group[index + step]?.id) }), t.reordered)}
            />
          )}
          <IconButton label={t.edit} onClick={() => setEditing(field)}><Pencil size={15} /></IconButton>
          <IconButton
            label={field.isArchived ? t.restore : t.archive}
            disabled={actions.busy}
            onClick={() => act(() => send("PATCH", `/fields/${field.id}`, { isArchived: !field.isArchived }))}
          >
            {field.isArchived ? <ArchiveRestore size={15} /> : <Archive size={15} />}
          </IconButton>
          <IconButton
            label={t.delete}
            danger
            onClick={() =>
              setConfirmation({
                title: fill(t.confirmDelete, { name: fieldLabel(field, locale) }),
                text: t.deleteFieldWarning,
                onConfirm: () => act(() => send("DELETE", `/fields/${field.id}?confirm=true`), t.deleted),
              })
            }
          >
            <Trash2 size={15} />
          </IconButton>
        </div>
      </li>
    );
  };

  return (
    <AdminPage
      title={t.tabFields}
      text={t.fieldsText}
      action={<button type="button" className={primaryButton} disabled={!data} onClick={() => setEditing("new")}><Plus size={16} /> {t.addField}</button>}
    >
      {!data ? (
        <LoadState error={error} onRetry={reload} />
      ) : (
        <>
          <div className="inline-flex flex-wrap gap-1 rounded-[12px] border border-line bg-surface p-1" role="tablist">
            {ENTITIES.map((e) => (
              <button key={e} type="button" role="tab" aria-selected={entity === e} onClick={() => setEntity(e)} className={`rounded-[9px] px-4 py-2 text-sm font-semibold ${entity === e ? "bg-surface-muted text-ink" : "text-muted"}`}>
                {t[`entity_${e}`]}
              </button>
            ))}
          </div>

          {active.length ? null : <p className={`${card} mt-5 text-center text-sm text-muted`}>{t.noFields}</p>}
          {groupBySection(active).map((group) => (
            <section key={group.section} className="mt-6">
              <h2 className="mb-2 text-xs font-bold tracking-[0.12em] text-muted uppercase">{sectionLabel(group.fields[0]!, locale) || t.otherFields}</h2>
              <ul className="grid gap-2">{group.fields.map((f) => row(f, group.fields))}</ul>
            </section>
          ))}

          {archived.length ? (
            <section className="mt-10">
              <h2 className="text-lg font-bold text-ink">{t.archived}</h2>
              <p className="mb-3 text-sm text-muted">{t.archivedHint}</p>
              <ul className="grid gap-2">{archived.map((f) => row(f, archived))}</ul>
            </section>
          ) : null}

          {editing ? (
            <FieldDialog
              entity={entity}
              field={editing === "new" ? null : editing}
              siblings={siblings}
              onClose={() => setEditing(null)}
              onSaved={() => {
                setEditing(null);
                actions.notify(t.saved);
                void reload();
              }}
            />
          ) : null}
        </>
      )}
      <ConfirmDialog confirmation={confirmation} onClose={() => setConfirmation(null)} />
      {actions.banner}
    </AdminPage>
  );
}
