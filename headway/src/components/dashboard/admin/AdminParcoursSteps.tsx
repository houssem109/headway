"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/components/language/LanguageProvider";
import { api, ApiError } from "@/lib/api";
import { emptyText, pickText, type LocalizedText } from "@/lib/forms";
import {
  newParcoursId,
  type ProcedureStep,
  type StepField,
  type StepFieldType,
  type StepRule,
} from "@/lib/parcours";
import type { Locale } from "@/locales";

const LOCALES: Locale[] = ["en", "fr", "ar"];
const FIELD_TYPES: StepFieldType[] = ["text", "textarea", "select", "radio", "checkbox", "date", "file", "anabin"];

function blankField(): StepField {
  return {
    id: newParcoursId("field"),
    key: newParcoursId("field"),
    type: "text",
    required: true,
    label: emptyText(),
    placeholder: emptyText(),
    help: emptyText(),
    options: [],
    showWhen: null,
    section: emptyText(),
    fillFrom: "",
  };
}

function blankStep(track: "verification" | "roadmap"): ProcedureStep {
  return {
    id: "",
    slug: "",
    title: { en: "New step", fr: "Nouvelle étape", ar: "خطوة جديدة" },
    description: emptyText(),
    helpUrl: "",
    statusNote: emptyText(),
    sortOrder: 0,
    track,
    requiresVerification: false,
    allowStudentEdit: true,
    published: false,
    fields: [],
    rules: [],
  };
}

function LocalizedInputs({
  label,
  value,
  onChange,
  multiline = false,
}: {
  label: string;
  value: LocalizedText;
  onChange: (value: LocalizedText) => void;
  multiline?: boolean;
}) {
  return (
    <div>
      <p className="text-sm font-semibold text-ink">{label}</p>
      <div className="mt-2 grid gap-2 md:grid-cols-3">
        {LOCALES.map((locale) =>
          multiline ? (
            <textarea
              key={locale}
              value={value[locale]}
              onChange={(event) => onChange({ ...value, [locale]: event.target.value })}
              rows={6}
              className="w-full rounded-2xl border border-line bg-page px-3 py-2 text-sm text-ink outline-none focus:border-highlight"
              aria-label={`${label} ${locale}`}
            />
          ) : (
            <input
              key={locale}
              value={value[locale]}
              onChange={(event) => onChange({ ...value, [locale]: event.target.value })}
              className="w-full rounded-2xl border border-line bg-page px-3 py-2 text-sm text-ink outline-none focus:border-highlight"
              aria-label={`${label} ${locale}`}
            />
          ),
        )}
      </div>
    </div>
  );
}

export default function AdminParcoursSteps({ track = "roadmap" }: { track?: "verification" | "roadmap" }) {
  const { locale, dictionary } = useLanguage();
  const copy = dictionary.dashboard;
  const parcours = copy.parcours;
  const [allSteps, setAllSteps] = useState<ProcedureStep[]>([]);
  const [universityUnlockStepIds, setUniversityUnlockStepIds] = useState<string[]>([]);
  const [anabinUnlockStepIds, setAnabinUnlockStepIds] = useState<string[]>([]);
  const [roadmapUnlockStepIds, setRoadmapUnlockStepIds] = useState<string[]>([]);
  const [draft, setDraft] = useState<ProcedureStep | null>(null);
  const [openFieldId, setOpenFieldId] = useState("");
  const [openRuleId, setOpenRuleId] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const steps = allSteps.filter((step) => (step.track || "verification") === track);
  const verificationSteps = allSteps.filter((step) => (step.track || "verification") === "verification" && step.published);
  const unlockChoices = verificationSteps.filter((step) => step.slug !== "profile");

  function load() {
    api<{
      steps: ProcedureStep[];
      universityUnlockStepIds: string[];
      anabinUnlockStepIds: string[];
      roadmapUnlockStepIds: string[];
    }>("/admin/parcours/steps")
      .then((result) => {
        const filtered = result.steps.filter((step) => (step.track || "verification") === track);
        setAllSteps(result.steps);
        setUniversityUnlockStepIds(result.universityUnlockStepIds || []);
        setAnabinUnlockStepIds(result.anabinUnlockStepIds || []);
        setRoadmapUnlockStepIds(result.roadmapUnlockStepIds || []);
        setDraft((current) => {
          const next = current ?? filtered[0] ?? null;
          return next ? { ...next, statusNote: next.statusNote ?? emptyText() } : null;
        });
      })
      .catch((caught) => {
        const code = caught instanceof ApiError ? caught.code : "REQUEST_FAILED";
        setError(copy.errors[code as keyof typeof copy.errors] || copy.errors.REQUEST_FAILED);
      });
  }

  useEffect(() => {
    load();
    // The first load fills the editor. Later reloads are triggered by save actions.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function saveDraft() {
    if (!draft) return;
    setError("");
    setStatus("");
    try {
      const saved = draft.id
        ? await api<ProcedureStep>(`/admin/parcours/steps/${draft.id}`, { method: "PUT", body: JSON.stringify({ ...draft, track }) })
        : await api<ProcedureStep>("/admin/parcours/steps", { method: "POST", body: JSON.stringify({ ...draft, track }) });
      setDraft(saved);
      setStatus(parcours.saved);
      load();
    } catch (caught) {
      const code = caught instanceof ApiError ? caught.code : "REQUEST_FAILED";
      setError(copy.errors[code as keyof typeof copy.errors] || copy.errors.REQUEST_FAILED);
    }
  }

  async function move(id: string, direction: -1 | 1) {
    await api("/admin/parcours/steps/" + id + "/move", { method: "POST", body: JSON.stringify({ direction }) });
    load();
  }

  async function remove(id: string) {
    if (!window.confirm(parcours.deleteConfirm)) return;
    await api(`/admin/parcours/steps/${id}`, { method: "DELETE" });
    setDraft(null);
    load();
  }

  return (
    <div className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-[260px_1fr]">
      <aside className="rounded-[24px] border border-line bg-surface p-4">
        <h1 className="text-xl font-bold text-ink">{track === "verification" ? parcours.adminVerification : parcours.adminSteps}</h1>
        <p className="mt-2 text-sm text-muted">{track === "verification" ? parcours.adminVerificationText : parcours.adminStepsText}</p>
        <button
          type="button"
          className="mt-4 w-full rounded-[10px] bg-primary px-3 py-2 text-sm font-semibold text-on-primary"
          onClick={() => {
            setDraft(blankStep(track));
            setOpenFieldId("");
            setOpenRuleId("");
          }}
        >
          {parcours.addStep}
        </button>
        <ul className="mt-4 grid gap-2">
          {steps.map((step) => (
            <li key={step.id} className="rounded-2xl border border-line p-3">
              <button
                type="button"
                className="w-full text-start text-sm font-semibold text-ink"
                onClick={() => {
                  setDraft({ ...step, statusNote: step.statusNote ?? emptyText() });
                  setOpenFieldId("");
                  setOpenRuleId("");
                }}
              >
                {pickText(step.title, locale)}
              </button>
              <p className="mt-1 text-xs text-muted">{step.published ? parcours.published : parcours.unpublished}</p>
              <div className="mt-2 flex gap-2">
                <button type="button" className="text-xs font-semibold text-primary" onClick={() => void move(step.id, -1)}>
                  {copy.forms.moveUp}
                </button>
                <button type="button" className="text-xs font-semibold text-primary" onClick={() => void move(step.id, 1)}>
                  {copy.forms.moveDown}
                </button>
                <button type="button" className="text-xs font-semibold text-primary" onClick={() => void remove(step.id)}>
                  {copy.forms.deleteForm}
                </button>
              </div>
            </li>
          ))}
        </ul>
        {track === "verification" ? (
        <div className="mt-5 border-t border-line pt-4">
          <p className="text-sm font-semibold text-ink">{parcours.unlockPages}</p>
          <p className="mt-1 text-xs leading-5 text-muted">{parcours.unlockPagesText}</p>
          <fieldset className="mt-3">
            <legend className="text-xs font-semibold text-ink">{copy.nav.chooseUniversity}</legend>
            <div className="mt-2 grid gap-2">
              {unlockChoices.map((step) => (
                <label key={`university-${step.id}`} className="flex items-center gap-2 text-xs text-ink">
                  <input
                    type="checkbox"
                    checked={universityUnlockStepIds.includes(step.id)}
                    onChange={(event) =>
                      setUniversityUnlockStepIds((current) =>
                        event.target.checked ? [...current, step.id] : current.filter((id) => id !== step.id),
                      )
                    }
                  />
                  {pickText(step.title, locale)}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="mt-3">
            <legend className="text-xs font-semibold text-ink">{copy.nav.anabin}</legend>
            <div className="mt-2 grid gap-2">
              {unlockChoices.map((step) => (
                <label key={`anabin-${step.id}`} className="flex items-center gap-2 text-xs text-ink">
                  <input
                    type="checkbox"
                    checked={anabinUnlockStepIds.includes(step.id)}
                    onChange={(event) =>
                      setAnabinUnlockStepIds((current) =>
                        event.target.checked ? [...current, step.id] : current.filter((id) => id !== step.id),
                      )
                    }
                  />
                  {pickText(step.title, locale)}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="mt-3">
            <legend className="text-xs font-semibold text-ink">{copy.nav.roadmap}</legend>
            <div className="mt-2 grid gap-2">
              {unlockChoices.map((step) => (
                <label key={`roadmap-${step.id}`} className="flex items-center gap-2 text-xs text-ink">
                  <input
                    type="checkbox"
                    checked={roadmapUnlockStepIds.includes(step.id)}
                    onChange={(event) =>
                      setRoadmapUnlockStepIds((current) =>
                        event.target.checked ? [...current, step.id] : current.filter((id) => id !== step.id),
                      )
                    }
                  />
                  {pickText(step.title, locale)}
                </label>
              ))}
            </div>
          </fieldset>
          <button
            type="button"
            className="mt-3 text-sm font-semibold text-primary"
            onClick={() =>
              void api("/admin/parcours/settings", {
                method: "PUT",
                body: JSON.stringify({
                  universityUnlockStepIds,
                  anabinUnlockStepIds,
                  roadmapUnlockStepIds,
                }),
              }).then(() => setStatus(parcours.saved))
            }
          >
            {parcours.saveUnlockPages}
          </button>
        </div>
        ) : null}
      </aside>

      {draft ? (
        <section className="grid gap-4 rounded-[24px] border border-line bg-surface p-5">
          <LocalizedInputs label={copy.forms.formTitle} value={draft.title} onChange={(title) => setDraft({ ...draft, title })} />
          <LocalizedInputs
            label={copy.forms.formDescription}
            value={draft.description}
            onChange={(description) => setDraft({ ...draft, description })}
          />
          <label className="text-sm font-semibold text-ink">
            {parcours.helpUrl}
            <input
              value={draft.helpUrl}
              onChange={(event) => setDraft({ ...draft, helpUrl: event.target.value })}
              className="mt-2 w-full rounded-2xl border border-line bg-page px-3 py-2 text-sm font-normal"
            />
          </label>
          <div>
            <LocalizedInputs
              label={parcours.statusNote}
              value={draft.statusNote ?? emptyText()}
              multiline
              onChange={(statusNote) => setDraft({ ...draft, statusNote })}
            />
            <p className="mt-2 text-xs leading-5 text-muted">{parcours.statusNoteHelp}</p>
          </div>
          <label className="flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={draft.requiresVerification}
              onChange={(event) => setDraft({ ...draft, requiresVerification: event.target.checked })}
            />
            {parcours.requiresVerification}
          </label>
          <label className="flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={draft.allowStudentEdit}
              onChange={(event) => setDraft({ ...draft, allowStudentEdit: event.target.checked })}
            />
            {parcours.allowStudentEdit}
          </label>
          <label className="flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={draft.published}
              onChange={(event) => setDraft({ ...draft, published: event.target.checked })}
            />
            {parcours.published}
          </label>

          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-ink">{copy.forms.fields}</h2>
              <button
                type="button"
                className="text-sm font-semibold text-primary"
                onClick={() => {
                  const field = blankField();
                  setDraft({ ...draft, fields: [...draft.fields, field] });
                  setOpenFieldId(field.id);
                  setOpenRuleId("");
                }}
              >
                {copy.forms.addField}
              </button>
            </div>
            <div className="mt-3 grid gap-2">
              {draft.fields.map((field, index) => {
                const open = openFieldId === field.id;
                const title = pickText(field.label, locale) || copy.forms.untitledField;
                const section = pickText(field.section || emptyText(), locale);
                return (
                <article key={field.id} className="overflow-hidden rounded-2xl border border-line">
                  <button
                    type="button"
                    aria-expanded={open}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3 text-start"
                    onClick={() => {
                      setOpenRuleId("");
                      setOpenFieldId((current) => (current === field.id ? "" : field.id));
                    }}
                  >
                    <span>
                      <span className="block text-sm font-semibold text-ink">{title}</span>
                      <span className="mt-1 block text-xs font-normal text-muted">
                        {parcours.fieldTypes[field.type]}
                        {section ? ` · ${section}` : ""}
                      </span>
                    </span>
                    <span className="text-lg text-muted">{open ? "−" : "+"}</span>
                  </button>
                  {open ? (
                  <div className="border-t border-line p-4">
                  <div className="grid gap-3 md:grid-cols-2">
                    <label className="text-xs font-semibold text-ink">
                      {copy.forms.fieldType}
                      <select
                        value={field.type}
                        onChange={(event) => {
                          const fields = [...draft.fields];
                          fields[index] = { ...field, type: event.target.value as StepFieldType };
                          setDraft({ ...draft, fields });
                        }}
                        className="mt-1 w-full rounded-xl border border-line bg-page px-3 py-2 text-sm font-normal"
                      >
                        {FIELD_TYPES.map((type) => (
                          <option key={type} value={type}>
                            {parcours.fieldTypes[type]}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="text-xs font-semibold text-ink">
                      {copy.forms.fieldKey}
                      <input
                        value={field.key}
                        onChange={(event) => {
                          const fields = [...draft.fields];
                          fields[index] = { ...field, key: event.target.value };
                          setDraft({ ...draft, fields });
                        }}
                        className="mt-1 w-full rounded-xl border border-line bg-page px-3 py-2 text-sm font-normal"
                      />
                    </label>
                  </div>
                  <div className="mt-3">
                    <LocalizedInputs
                      label={parcours.fieldSection}
                      value={field.section || emptyText()}
                      onChange={(section) => {
                        const fields = [...draft.fields];
                        fields[index] = { ...field, section };
                        setDraft({ ...draft, fields });
                      }}
                    />
                  </div>
                  <label className="mt-3 block text-xs font-semibold text-ink">
                    {parcours.fillFromSettings}
                    <input
                      value={field.fillFrom || ""}
                      onChange={(event) => {
                        const fields = [...draft.fields];
                        fields[index] = { ...field, fillFrom: event.target.value };
                        setDraft({ ...draft, fields });
                      }}
                      placeholder="firstName"
                      className="mt-1 w-full rounded-xl border border-line bg-page px-3 py-2 text-sm font-normal"
                    />
                    <span className="mt-1 block text-xs font-normal text-muted">{parcours.fillFromHelp}</span>
                  </label>
                  <div className="mt-3">
                    <LocalizedInputs
                      label={copy.forms.fieldLabel}
                      value={field.label}
                      onChange={(label) => {
                        const fields = [...draft.fields];
                        fields[index] = { ...field, label };
                        setDraft({ ...draft, fields });
                      }}
                    />
                  </div>
                  {field.type === "file" ? (
                    <div className="mt-3">
                      <LocalizedInputs
                        label={parcours.fileHelp}
                        value={field.help}
                        onChange={(help) => {
                          const fields = [...draft.fields];
                          fields[index] = { ...field, help };
                          setDraft({ ...draft, fields });
                        }}
                      />
                    </div>
                  ) : null}
                  {field.type === "select" || field.type === "radio" ? (
                    <label className="mt-3 block text-xs font-semibold text-ink">
                      {copy.forms.options}
                      <textarea
                        value={field.options.map((option) => `${option.value}|${option.label.fr || option.label.en}`).join("\n")}
                        onChange={(event) => {
                          const options = event.target.value
                            .split("\n")
                            .map((line) => line.trim())
                            .filter(Boolean)
                            .map((line) => {
                              const [rawValue, rawLabel] = line.split("|");
                              const value = (rawValue || "").trim();
                              const text = (rawLabel || value).trim();
                              const previous = field.options.find((option) => option.value === value);
                              return {
                                id: previous?.id || newParcoursId("opt"),
                                value,
                                label:
                                  previous && (previous.label.fr === text || previous.label.en === text)
                                    ? previous.label
                                    : { en: text, fr: text, ar: text },
                              };
                            });
                          const fields = [...draft.fields];
                          fields[index] = { ...field, options };
                          setDraft({ ...draft, fields });
                        }}
                        className="mt-1 min-h-24 w-full rounded-xl border border-line bg-page px-3 py-2 text-sm font-normal"
                      />
                    </label>
                  ) : null}
                  <label className="mt-3 flex items-center gap-2 text-sm text-ink">
                    <input
                      type="checkbox"
                      checked={field.required}
                      onChange={(event) => {
                        const fields = [...draft.fields];
                        fields[index] = { ...field, required: event.target.checked };
                        setDraft({ ...draft, fields });
                      }}
                    />
                    {copy.forms.required}
                  </label>
                  <label className="mt-3 block text-xs font-semibold text-ink">
                    {parcours.showWhen}
                    <input
                      value={field.showWhen ? `${field.showWhen.key}=${field.showWhen.value}` : ""}
                      placeholder="funding=sponsorship"
                      onChange={(event) => {
                        const [key, value] = event.target.value.split("=");
                        const fields = [...draft.fields];
                        fields[index] = {
                          ...field,
                          showWhen: key && value ? { key: key.trim(), value: value.trim() } : null,
                        };
                        setDraft({ ...draft, fields });
                      }}
                      className="mt-1 w-full rounded-xl border border-line bg-page px-3 py-2 text-sm font-normal"
                    />
                  </label>
                  <button
                    type="button"
                    className="mt-3 text-xs font-semibold text-primary"
                    onClick={() => {
                      setDraft({ ...draft, fields: draft.fields.filter((item) => item.id !== field.id) });
                      setOpenFieldId((current) => (current === field.id ? "" : current));
                    }}
                  >
                    {copy.forms.removeField}
                  </button>
                  </div>
                  ) : null}
                </article>
                );
              })}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-ink">{parcours.rules}</h2>
              <button
                type="button"
                className="text-sm font-semibold text-primary"
                onClick={() => {
                  const rule: StepRule = {
                    id: newParcoursId("rule"),
                    fieldKey: draft.fields[0]?.key || "",
                    match: "equals",
                    value: "",
                    outcome: "continue",
                    message: emptyText(),
                    linkUrl: "",
                    linkLabel: emptyText(),
                    showContact: false,
                  };
                  setDraft({ ...draft, rules: [...draft.rules, rule] });
                  setOpenFieldId("");
                  setOpenRuleId(rule.id);
                }}
              >
                {parcours.addRule}
              </button>
            </div>
            <div className="mt-3 grid gap-2">
              {draft.rules.map((rule, index) => {
                const open = openRuleId === rule.id;
                const linkedField = draft.fields.find((field) => field.key === rule.fieldKey);
                const title = (linkedField && pickText(linkedField.label, locale)) || rule.fieldKey || parcours.untitledRule;
                const matchLabel = rule.match === "status" ? parcours.matchStatus : parcours.matchAnswer;
                const outcomeLabel =
                  rule.outcome === "verify"
                    ? parcours.outcomeVerify
                    : rule.outcome === "block"
                      ? parcours.outcomeBlock
                      : parcours.outcomeContinue;
                const summary = [matchLabel, rule.value, outcomeLabel].filter(Boolean).join(" · ");
                return (
                <article key={rule.id} className="overflow-hidden rounded-2xl border border-line">
                  <button
                    type="button"
                    aria-expanded={open}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3 text-start"
                    onClick={() => {
                      setOpenFieldId("");
                      setOpenRuleId((current) => (current === rule.id ? "" : rule.id));
                    }}
                  >
                    <span>
                      <span className="block text-sm font-semibold text-ink">{title}</span>
                      <span className="mt-1 block text-xs font-normal text-muted">{summary}</span>
                    </span>
                    <span className="text-lg text-muted">{open ? "−" : "+"}</span>
                  </button>
                  {open ? (
                  <div className="border-t border-line p-4">
                    <div className="grid gap-3 md:grid-cols-2">
                      <label className="text-xs font-semibold text-ink">
                        {parcours.ruleField}
                        <select
                          value={rule.fieldKey}
                          onChange={(event) => {
                            const rules = [...draft.rules];
                            rules[index] = { ...rule, fieldKey: event.target.value };
                            setDraft({ ...draft, rules });
                          }}
                          className="mt-1 w-full rounded-xl border border-line bg-page px-3 py-2 text-sm font-normal"
                        >
                          {draft.fields.map((field) => (
                            <option key={field.key} value={field.key}>
                              {pickText(field.label, locale) || field.key}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="text-xs font-semibold text-ink">
                        {parcours.ruleMatch}
                        <select
                          value={rule.match}
                          onChange={(event) => {
                            const rules = [...draft.rules];
                            rules[index] = { ...rule, match: event.target.value as StepRule["match"] };
                            setDraft({ ...draft, rules });
                          }}
                          className="mt-1 w-full rounded-xl border border-line bg-page px-3 py-2 text-sm font-normal"
                        >
                          <option value="equals">{parcours.matchAnswer}</option>
                          <option value="status">{parcours.matchStatus}</option>
                        </select>
                      </label>
                      <label className="text-xs font-semibold text-ink">
                        {parcours.ruleValue}
                        <input
                          value={rule.value}
                          onChange={(event) => {
                            const rules = [...draft.rules];
                            rules[index] = { ...rule, value: event.target.value };
                            setDraft({ ...draft, rules });
                          }}
                          className="mt-1 w-full rounded-xl border border-line bg-page px-3 py-2 text-sm font-normal"
                          placeholder={parcours.ruleValue}
                        />
                      </label>
                      <label className="text-xs font-semibold text-ink">
                        {parcours.ruleOutcome}
                        <select
                          value={rule.outcome}
                          onChange={(event) => {
                            const rules = [...draft.rules];
                            rules[index] = { ...rule, outcome: event.target.value as StepRule["outcome"] };
                            setDraft({ ...draft, rules });
                          }}
                          className="mt-1 w-full rounded-xl border border-line bg-page px-3 py-2 text-sm font-normal"
                        >
                          <option value="continue">{parcours.outcomeContinue}</option>
                          <option value="verify">{parcours.outcomeVerify}</option>
                          <option value="block">{parcours.outcomeBlock}</option>
                        </select>
                      </label>
                    </div>
                    <div className="mt-4">
                      <p className="text-sm font-semibold text-ink">{parcours.ruleMessage}</p>
                      <div className="mt-2 grid gap-2 md:grid-cols-3">
                        {LOCALES.map((item) => (
                          <label key={item} className="block text-xs font-semibold text-muted">
                            {copy.forms.languages[item]}
                            <input
                              value={rule.message[item]}
                              onChange={(event) => {
                                const rules = [...draft.rules];
                                rules[index] = { ...rule, message: { ...rule.message, [item]: event.target.value } };
                                setDraft({ ...draft, rules });
                              }}
                              className="mt-1 w-full rounded-2xl border border-line bg-page px-3 py-2 text-sm font-normal text-ink outline-none focus:border-highlight"
                            />
                          </label>
                        ))}
                      </div>
                    </div>
                    <label className="mt-4 block text-xs font-semibold text-ink">
                      {parcours.ruleLink}
                      <input
                        value={rule.linkUrl}
                        onChange={(event) => {
                          const rules = [...draft.rules];
                          rules[index] = { ...rule, linkUrl: event.target.value };
                          setDraft({ ...draft, rules });
                        }}
                        className="mt-1 w-full rounded-xl border border-line bg-page px-3 py-2 text-sm font-normal"
                        placeholder="https://"
                      />
                    </label>
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                      <label className="flex items-center gap-2 text-sm text-ink">
                        <input
                          type="checkbox"
                          checked={rule.showContact}
                          onChange={(event) => {
                            const rules = [...draft.rules];
                            rules[index] = { ...rule, showContact: event.target.checked };
                            setDraft({ ...draft, rules });
                          }}
                        />
                        {parcours.showContact}
                      </label>
                      <button
                        type="button"
                        className="text-xs font-semibold text-primary"
                        onClick={() => {
                          setDraft({ ...draft, rules: draft.rules.filter((item) => item.id !== rule.id) });
                          setOpenRuleId((current) => (current === rule.id ? "" : current));
                        }}
                      >
                        {parcours.removeRule}
                      </button>
                    </div>
                  </div>
                  ) : null}
                </article>
                );
              })}
            </div>
          </div>

          {error ? <p className="text-sm text-ink">{error}</p> : null}
          {status ? <p className="text-sm text-ink">{status}</p> : null}
          <button type="button" onClick={() => void saveDraft()} className="rounded-[10px] bg-primary px-4 py-2 text-sm font-semibold text-on-primary">
            {copy.forms.save}
          </button>
        </section>
      ) : null}
    </div>
  );
}
