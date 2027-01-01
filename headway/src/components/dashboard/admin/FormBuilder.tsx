"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/components/language/LanguageProvider";
import { api, ApiError } from "@/lib/api";
import {
  emptyText,
  FIELD_TYPES,
  newId,
  pickText,
  slugKey,
  type FieldType,
  type FormCatalog,
  type FormDefinition,
  type FormField,
  type LocalizedText,
} from "@/lib/forms";
import type { Locale } from "@/locales";

const LOCALES: Locale[] = ["en", "fr", "ar"];

function LocalizedInputs({
  label,
  value,
  onChange,
}: {
  label: string;
  value: LocalizedText;
  onChange: (value: LocalizedText) => void;
}) {
  const { dictionary } = useLanguage();
  const copy = dictionary.dashboard.forms;

  return (
    <div>
      <p className="text-sm font-semibold text-ink">{label}</p>
      <div className="mt-2 grid gap-2 md:grid-cols-3">
        {LOCALES.map((locale) => (
          <label key={locale} className="block text-xs font-semibold text-muted">
            {copy.languages[locale]}
            <input
              value={value[locale]}
              onChange={(event) => onChange({ ...value, [locale]: event.target.value })}
              className="mt-1 w-full rounded-2xl border border-line bg-page px-3 py-2 text-sm font-normal text-ink outline-none focus:border-highlight"
            />
          </label>
        ))}
      </div>
    </div>
  );
}

function blankField(): FormField {
  return {
    id: newId("field"),
    key: newId("field"),
    type: "text",
    required: true,
    label: emptyText(),
    placeholder: emptyText(),
    options: [],
    showWhen: null,
  };
}

function blankForm(): FormDefinition {
  return {
    id: newId("form"),
    title: { en: "New form", fr: "Nouveau formulaire", ar: "نموذج جديد" },
    description: emptyText(),
    fields: [],
  };
}

export default function FormBuilder({ mode }: { mode: "steps" | "profile" }) {
  const { locale, dictionary } = useLanguage();
  const copy = dictionary.dashboard;
  const formsCopy = copy.forms;
  const [catalog, setCatalog] = useState<FormCatalog | null>(null);
  const [selectedId, setSelectedId] = useState(mode === "profile" ? "profile" : "");
  const [draft, setDraft] = useState<FormDefinition | null>(null);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [pending, setPending] = useState(false);
  const [openFieldId, setOpenFieldId] = useState("");

  useEffect(() => {
    api<FormCatalog>("/admin/forms")
      .then((result) => {
        setCatalog(result);
        const first = mode === "profile" ? result.profile : result.steps[0];
        if (first) {
          setSelectedId(first.id);
          setDraft(structuredClone(first));
        }
      })
      .catch((caught) => {
        const code = caught instanceof ApiError ? caught.code : "REQUEST_FAILED";
        setError(copy.errors[code as keyof typeof copy.errors] || copy.errors.REQUEST_FAILED);
      });
  }, [copy.errors, mode]);

  function addField() {
    if (!draft) return;
    const field = blankField();
    setDraft({ ...draft, fields: [...draft.fields, field] });
    setOpenFieldId(field.id);
  }

  function openForm(form: FormDefinition) {
    setSelectedId(form.id);
    setDraft(structuredClone(form));
    setOpenFieldId("");
    setStatus("");
    setError("");
  }

  async function persistSteps(steps: FormDefinition[]) {
    setPending(true);
    setError("");
    try {
      const saved = await api<FormCatalog>("/admin/forms/steps", {
        method: "PUT",
        body: JSON.stringify({ steps }),
      });
      setCatalog(saved);
      setStatus(formsCopy.saved);
      return saved;
    } catch (caught) {
      const code = caught instanceof ApiError ? caught.code : "REQUEST_FAILED";
      setError(copy.errors[code as keyof typeof copy.errors] || formsCopy.invalid);
      return null;
    } finally {
      setPending(false);
    }
  }

  async function saveDraft() {
    if (!draft || !catalog) return;
    setPending(true);
    setError("");
    setStatus("");

    try {
      if (mode === "profile") {
        const saved = await api<FormCatalog>("/admin/forms/profile", {
          method: "PUT",
          body: JSON.stringify(draft),
        });
        setCatalog(saved);
        setDraft(structuredClone(saved.profile));
      } else {
        const steps = catalog.steps.map((step) => (step.id === draft.id ? draft : step));
        const saved = await persistSteps(steps);
        if (!saved) return;
        const current = saved.steps.find((step) => step.id === draft.id);
        if (current) setDraft(structuredClone(current));
      }
      setStatus(formsCopy.saved);
    } catch (caught) {
      const code = caught instanceof ApiError ? caught.code : "REQUEST_FAILED";
      setError(copy.errors[code as keyof typeof copy.errors] || formsCopy.invalid);
    } finally {
      setPending(false);
    }
  }

  async function addForm() {
    if (!catalog) return;
    const created = blankForm();
    const saved = await persistSteps([...catalog.steps, created]);
    if (saved) openForm(created);
  }

  async function removeForm(id: string) {
    if (!catalog || !window.confirm(formsCopy.deleteConfirm)) return;
    const steps = catalog.steps.filter((step) => step.id !== id);
    const saved = await persistSteps(steps);
    if (!saved) return;
    if (saved.steps[0]) openForm(saved.steps[0]);
    else {
      setSelectedId("");
      setDraft(null);
    }
  }

  async function moveForm(id: string, direction: -1 | 1) {
    if (!catalog) return;
    const index = catalog.steps.findIndex((step) => step.id === id);
    const nextIndex = index + direction;
    if (index < 0 || nextIndex < 0 || nextIndex >= catalog.steps.length) return;
    const steps = [...catalog.steps];
    const [item] = steps.splice(index, 1);
    steps.splice(nextIndex, 0, item);
    const saved = await persistSteps(steps);
    if (saved && draft) {
      const current = saved.steps.find((step) => step.id === draft.id);
      if (current) setSelectedId(current.id);
    }
  }

  function updateField(index: number, patch: Partial<FormField>) {
    if (!draft) return;
    const fields = draft.fields.map((field, fieldIndex) =>
      fieldIndex === index ? { ...field, ...patch } : field,
    );
    setDraft({ ...draft, fields });
  }

  function moveField(index: number, direction: -1 | 1) {
    if (!draft) return;
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= draft.fields.length) return;
    const fields = [...draft.fields];
    const [item] = fields.splice(index, 1);
    fields.splice(nextIndex, 0, item);
    setDraft({ ...draft, fields });
  }

  return (
    <div className="mx-auto max-w-6xl">
      <p className="text-xs font-semibold tracking-[0.18em] text-highlight uppercase">
        {copy.adminEyebrow}
      </p>
      <h1 className="mt-3 text-3xl font-bold text-ink">
        {mode === "profile" ? formsCopy.profileTitle : formsCopy.stepsTitle}
      </h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
        {mode === "profile" ? formsCopy.profileText : formsCopy.stepsText}
      </p>

      {error ? <p className="mt-4 text-sm text-ink">{error}</p> : null}
      {status ? <p className="mt-4 text-sm text-highlight">{status}</p> : null}

      <div className={`mt-6 grid gap-5 ${mode === "steps" ? "lg:grid-cols-[280px_1fr]" : ""}`}>
        {mode === "steps" ? (
          <aside className="rounded-[28px] border border-line bg-surface p-4">
            <button
              type="button"
              onClick={addForm}
              disabled={pending}
              className="w-full rounded-full bg-primary px-4 py-3 text-sm font-semibold text-on-primary"
            >
              {formsCopy.addForm}
            </button>
            <div className="mt-4 flex flex-col gap-2">
              {(catalog?.steps || []).map((step, index) => (
                <div
                  key={step.id}
                  className={`rounded-2xl border px-3 py-3 ${
                    selectedId === step.id ? "border-highlight bg-chip" : "border-line"
                  }`}
                >
                  <button type="button" onClick={() => openForm(step)} className="w-full text-start">
                    <span className="text-xs text-muted">
                      {formsCopy.step} {index + 1}
                    </span>
                    <span className="mt-1 block text-sm font-semibold text-ink">
                      {pickText(step.title, locale)}
                    </span>
                  </button>
                  <div className="mt-2 flex flex-wrap gap-2 text-xs">
                    <button type="button" onClick={() => moveForm(step.id, -1)}>
                      {formsCopy.moveUp}
                    </button>
                    <button type="button" onClick={() => moveForm(step.id, 1)}>
                      {formsCopy.moveDown}
                    </button>
                    <button type="button" onClick={() => removeForm(step.id)}>
                      {formsCopy.deleteForm}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </aside>
        ) : null}

        {draft ? (
          <section className="rounded-[28px] border border-line bg-surface p-5">
            <div className="grid gap-4">
              <LocalizedInputs
                label={formsCopy.formTitle}
                value={draft.title}
                onChange={(title) => setDraft({ ...draft, title })}
              />
              <LocalizedInputs
                label={formsCopy.formDescription}
                value={draft.description}
                onChange={(description) => setDraft({ ...draft, description })}
              />
            </div>

            <h2 className="mt-6 text-lg font-bold text-ink">{formsCopy.fields}</h2>

            <div className="mt-4 flex flex-col gap-4">
              {draft.fields.map((field, index) => {
                const open = openFieldId === field.id;
                const title = pickText(field.label, locale) || formsCopy.untitledField;
                return (
                <article
                  key={field.id}
                  id={`form-field-${field.id}`}
                  className="overflow-hidden rounded-3xl border border-line"
                >
                  <button
                    type="button"
                    aria-expanded={open}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3 text-start"
                    onClick={() => setOpenFieldId((current) => (current === field.id ? "" : field.id))}
                  >
                    <span>
                      <span className="block text-sm font-semibold text-ink">{title}</span>
                      <span className="mt-1 block text-xs font-normal text-muted">{formsCopy.types[field.type]}</span>
                    </span>
                    <span className="text-lg text-muted">{open ? "−" : "+"}</span>
                  </button>
                  {open ? (
                  <div className="border-t border-line p-4">
                  <div className="grid gap-3 md:grid-cols-2">
                    <label className="text-sm font-semibold text-ink">
                      {formsCopy.fieldType}
                      <select
                        value={field.type}
                        onChange={(event) =>
                          updateField(index, {
                            type: event.target.value as FieldType,
                            options:
                              event.target.value === "select" || event.target.value === "radio"
                                ? field.options.length
                                  ? field.options
                                  : [
                                      {
                                        id: newId("option"),
                                        value: "option1",
                                        label: {
                                          en: "Option 1",
                                          fr: "Option 1",
                                          ar: "الخيار 1",
                                        },
                                      },
                                    ]
                                : [],
                          })
                        }
                        className="mt-2 w-full rounded-2xl border border-line bg-page px-3 py-2 text-sm font-normal"
                      >
                        {FIELD_TYPES.map((type) => (
                          <option key={type} value={type}>
                            {formsCopy.types[type]}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="text-sm font-semibold text-ink">
                      <span className="inline-flex items-center gap-1">
                        <label htmlFor={`field-key-${field.id}`}>{formsCopy.fieldKey}</label>
                        <span className="group relative inline-flex">
                          <button
                            type="button"
                            className="inline-flex h-5 w-5 items-center justify-center rounded-full text-base leading-none text-highlight"
                            aria-label={formsCopy.fieldKeyHelp}
                          >
                            *
                          </button>
                          <span
                            role="tooltip"
                            className="pointer-events-none absolute start-0 bottom-7 z-20 hidden w-72 rounded-2xl border border-line bg-surface p-3 text-xs font-normal leading-5 text-ink shadow-sm group-hover:block group-focus-within:block"
                          >
                            {formsCopy.fieldKeyHelp}
                          </span>
                        </span>
                      </span>
                      <input
                        id={`field-key-${field.id}`}
                        value={field.key}
                        onChange={(event) => updateField(index, { key: event.target.value })}
                        className="mt-2 w-full rounded-2xl border border-line bg-page px-3 py-2 text-sm font-normal"
                      />
                    </div>
                  </div>

                  <div className="mt-3">
                    <LocalizedInputs
                      label={formsCopy.fieldLabel}
                      value={field.label}
                      onChange={(label) =>
                        updateField(index, {
                          label,
                          key: field.key.startsWith("field_") ? slugKey(label.en) : field.key,
                        })
                      }
                    />
                  </div>
                  <div className="mt-3">
                    <LocalizedInputs
                      label={formsCopy.placeholder}
                      value={field.placeholder}
                      onChange={(placeholder) => updateField(index, { placeholder })}
                    />
                  </div>

                  <label className="mt-3 flex items-center gap-2 text-sm font-semibold text-ink">
                    <input
                      type="checkbox"
                      checked={field.required}
                      onChange={(event) => updateField(index, { required: event.target.checked })}
                    />
                    {formsCopy.required}
                  </label>

                  <div className="mt-3">
                    <label className="text-sm font-semibold text-ink">
                      {formsCopy.showWhenField}
                      <select
                        value={field.showWhen?.key || ""}
                        onChange={(event) =>
                          updateField(index, {
                            showWhen: event.target.value ? { key: event.target.value } : null,
                          })
                        }
                        className="mt-2 w-full rounded-2xl border border-line bg-page px-3 py-2 text-sm font-normal"
                      >
                        <option value="">{formsCopy.showWhenAlways}</option>
                        {draft.fields
                          .filter((item) => item.id !== field.id)
                          .map((item) => (
                            <option key={item.id} value={item.key}>
                              {pickText(item.label, locale) || item.key}
                            </option>
                          ))}
                      </select>
                    </label>
                    {field.showWhen ? (
                      <p className="mt-2 text-xs font-normal text-muted">{formsCopy.showWhenFilled}</p>
                    ) : null}
                  </div>

                  {field.type === "select" || field.type === "radio" ? (
                    <div className="mt-4">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-semibold text-ink">{formsCopy.options}</p>
                        <button
                          type="button"
                          onClick={() =>
                            updateField(index, {
                              options: [
                                ...field.options,
                                {
                                  id: newId("option"),
                                  value: `option${field.options.length + 1}`,
                                  label: emptyText(),
                                },
                              ],
                            })
                          }
                          className="text-sm font-semibold text-ink"
                        >
                          {formsCopy.addOption}
                        </button>
                      </div>
                      <div className="mt-3 flex flex-col gap-3">
                        {field.options.map((option, optionIndex) => (
                          <div key={option.id} className="rounded-2xl bg-surface-muted p-3">
                            <label className="text-xs font-semibold text-muted">
                              {formsCopy.optionValue}
                              <input
                                value={option.value}
                                onChange={(event) => {
                                  const options = field.options.map((item, current) =>
                                    current === optionIndex
                                      ? { ...item, value: event.target.value }
                                      : item,
                                  );
                                  updateField(index, { options });
                                }}
                                className="mt-1 w-full rounded-2xl border border-line bg-page px-3 py-2 text-sm font-normal text-ink"
                              />
                            </label>
                            <div className="mt-2">
                              <LocalizedInputs
                                label={formsCopy.optionLabel}
                                value={option.label}
                                onChange={(label) => {
                                  const options = field.options.map((item, current) =>
                                    current === optionIndex ? { ...item, label } : item,
                                  );
                                  updateField(index, { options });
                                }}
                              />
                            </div>
                            <button
                              type="button"
                              className="mt-2 text-xs font-semibold text-ink"
                              onClick={() =>
                                updateField(index, {
                                  options: field.options.filter((_, current) => current !== optionIndex),
                                })
                              }
                            >
                              {formsCopy.removeOption}
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  <div className="mt-3 flex flex-wrap gap-3 text-sm font-semibold text-ink">
                    <button type="button" onClick={() => moveField(index, -1)}>
                      {formsCopy.moveUp}
                    </button>
                    <button type="button" onClick={() => moveField(index, 1)}>
                      {formsCopy.moveDown}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDraft({
                          ...draft,
                          fields: draft.fields.filter((_, fieldIndex) => fieldIndex !== index),
                        });
                        setOpenFieldId((current) => (current === field.id ? "" : current));
                      }}
                    >
                      {formsCopy.removeField}
                    </button>
                  </div>
                  </div>
                  ) : null}
                </article>
                );
              })}
            </div>

            <div className="mt-6 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={saveDraft}
                disabled={pending}
                className="rounded-full bg-primary px-5 py-3 text-sm font-semibold text-on-primary disabled:opacity-70"
              >
                {pending ? formsCopy.saving : formsCopy.save}
              </button>
              <button
                type="button"
                onClick={addField}
                className="rounded-full border border-line px-4 py-2 text-sm font-semibold text-ink"
              >
                {formsCopy.addField}
              </button>
            </div>
          </section>
        ) : (
          <p className="text-sm text-muted">{formsCopy.noForms}</p>
        )}
      </div>
    </div>
  );
}
