"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLanguage } from "@/components/language/LanguageProvider";
import { api, ApiError, uploadFile } from "@/lib/api";
import { countries } from "@/lib/countries";
import { pickText } from "@/lib/forms";
import {
  fieldVisible,
  type InstitutionChoice,
  type ProcedureStep,
  type StepFileMeta,
  type StudentStepProgress,
} from "@/lib/parcours";

type StepPayload = {
  step: ProcedureStep;
  progress: StudentStepProgress;
  files: StepFileMeta[];
  contactEmail: string;
};

const inputClass =
  "mt-2 w-full rounded-[8px] border border-line bg-surface px-3 py-2.5 text-sm font-normal text-ink outline-none focus:border-highlight";

function isRequired(field: { required?: boolean }) {
  return field.required !== false;
}

function RequiredMark({ required }: { required: boolean }) {
  if (!required) return null;
  return <span className="text-[#d0564a]"> *</span>;
}

function StatusNote({ text }: { text: string }) {
  const parts = text.split(/(https?:\/\/[^\s]+)/gi);
  return (
    <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-ink">
      {parts.map((part, index) =>
        /^https?:\/\//i.test(part) ? (
          <a
            key={`${part}-${index}`}
            href={part}
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-primary underline"
          >
            {part}
          </a>
        ) : (
          <span key={`${part}-${index}`}>{part}</span>
        ),
      )}
    </p>
  );
}

function fieldFilled(
  field: { key: string; type: string },
  answers: Record<string, string>,
  files: StepFileMeta[],
) {
  const value = (answers[field.key] ?? "").trim();
  if (field.type === "checkbox") return value === "true";
  if (field.type === "file") {
    return value.split(",").some(Boolean) || files.some((file) => file.fieldKey === field.key);
  }
  return Boolean(value);
}

function answersFromStep(result: StepPayload, locale: keyof (typeof countries)[number]["names"]) {
  const nextAnswers = { ...result.progress.answers };
  for (const field of result.step.fields) {
    if (field.fillFrom !== "country") continue;
    const current = nextAnswers[field.key];
    const country = countries.find((item) => item.code === current || Object.values(item.names).includes(current));
    if (country) nextAnswers[field.key] = country.names[locale];
  }
  return nextAnswers;
}

export default function StudentParcoursStep({ stepId }: { stepId: string }) {
  const router = useRouter();
  const { locale, dictionary } = useLanguage();
  const copy = dictionary.dashboard;
  const parcours = copy.parcours;
  const [payload, setPayload] = useState<StepPayload | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [files, setFiles] = useState<StepFileMeta[]>([]);
  const [institutions, setInstitutions] = useState<InstitutionChoice[]>([]);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [openSection, setOpenSection] = useState("");

  useEffect(() => {
    api<StepPayload>(`/student/parcours/${stepId}`)
      .then((result) => {
        setPayload(result);
        setAnswers(answersFromStep(result, locale));
        setFiles(result.files);
        if (result.step.slug && result.step.slug !== stepId) {
          router.replace(`/student/parcours/${result.step.slug}`);
        }
      })
      .catch((caught) => {
        const code = caught instanceof ApiError ? caught.code : "REQUEST_FAILED";
        setError(copy.errors[code as keyof typeof copy.errors] || copy.errors.REQUEST_FAILED);
      });
  }, [copy, locale, stepId]);

  useEffect(() => {
    if (!payload?.step.fields.some((field) => field.type === "anabin")) return;
    api<{ institutions: InstitutionChoice[] }>("/student/parcours/institutions")
      .then((result) => setInstitutions(result.institutions))
      .catch(() => setInstitutions([]));
  }, [payload]);

  const editable =
    payload?.progress.status === "in_progress" ||
    payload?.progress.status === "changes_requested" ||
    Boolean(
      payload?.step.allowStudentEdit &&
        (payload.progress.status === "completed" || payload.progress.status === "submitted" || payload.progress.status === "blocked"),
    );
  const selected = institutions.find((item) => item.id === answers.institution);
  const grouped = Boolean(payload?.step.fields.some((field) => field.section && pickText(field.section, locale)));
  const sections = useMemo(() => {
    if (!payload) return [];
    const groups: Array<{ key: string; title: string; fields: typeof payload.step.fields }> = [];
    for (const field of payload.step.fields) {
      const title = field.section ? pickText(field.section, locale) : "";
      const key = title || "_";
      const current = groups[groups.length - 1];
      if (current && current.key === key) {
        current.fields.push(field);
      } else {
        groups.push({ key, title, fields: [field] });
      }
    }
    return groups;
  }, [locale, payload]);
  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const list = needle
      ? institutions.filter((item) => `${item.name} ${item.acronym} ${item.city}`.toLowerCase().includes(needle))
      : institutions;
    return list;
  }, [institutions, query]);

  async function onUpload(fieldKey: string, fileList: FileList | null) {
    const selected = [...(fileList ?? [])];
    if (selected.length === 0) return;
    try {
      for (const file of selected) {
        const body = new FormData();
        body.append("fieldKey", fieldKey);
        body.append("file", file);
        const saved = await uploadFile<StepFileMeta>(`/student/parcours/${stepId}/files`, body);
        setFiles((current) => [...current, saved]);
        setAnswers((current) => ({
          ...current,
          [fieldKey]: [...(current[fieldKey] ? current[fieldKey].split(",") : []), saved.id].join(","),
        }));
      }
    } catch (caught) {
      const code = caught instanceof ApiError ? caught.code : "REQUEST_FAILED";
      setError(copy.errors[code as keyof typeof copy.errors] || copy.errors.REQUEST_FAILED);
    }
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!editable || !payload) return;
    const missing = payload.step.fields.find(
      (field) => fieldVisible(field, answers) && isRequired(field) && !fieldFilled(field, answers, files),
    );
    if (missing) {
      const sectionTitle = missing.section ? pickText(missing.section, locale) : "";
      if (sectionTitle) setOpenSection(sectionTitle);
      setError(copy.forms.completeRequired);
      return;
    }
    setPending(true);
    setError("");
    try {
      const result = await api<StepPayload>(`/student/parcours/${stepId}/submit`, {
        method: "POST",
        body: JSON.stringify({ answers }),
      });
      setPayload(result);
      setAnswers(answersFromStep(result, locale));
      setFiles(result.files);
      if (result.progress.status === "completed") {
        router.push("/student/parcours");
        router.refresh();
      }
    } catch (caught) {
      try {
        const current = await api<StepPayload>(`/student/parcours/${stepId}`);
        if (payload && current.progress.status !== payload.progress.status) {
          setPayload(current);
          setAnswers(answersFromStep(current, locale));
          setFiles(current.files);
          if (current.progress.status === "completed") {
            router.push("/student/parcours");
            router.refresh();
          }
          return;
        }
      } catch {
        // Keep the original save error when the step cannot be reloaded.
      }
      const code = caught instanceof ApiError ? caught.code : "REQUEST_FAILED";
      setError(copy.errors[code as keyof typeof copy.errors] || copy.errors.REQUEST_FAILED);
    } finally {
      setPending(false);
    }
  }

  if (error && !payload) {
    return (
      <div className="mx-auto max-w-3xl">
        <p className="rounded-2xl bg-surface-muted px-4 py-3 text-sm text-ink">{error}</p>
        <Link href="/student/parcours" className="mt-4 inline-block text-sm font-semibold text-primary">
          {parcours.back}
        </Link>
      </div>
    );
  }
  if (!payload) return <p className="text-sm text-muted">{copy.loading}</p>;

  const { step, progress } = payload;

  return (
    <div className="mx-auto max-w-6xl">
      <Link
        href={step.slug === "profile" ? "/student" : step.track === "roadmap" ? "/student/roadmap" : "/student/parcours"}
        className="text-sm font-semibold text-primary"
      >
        {step.slug === "profile" ? copy.nav.home : step.track === "roadmap" ? parcours.backRoadmap : parcours.back}
      </Link>
      <h1 className="mt-4 text-3xl font-bold text-ink">{pickText(step.title, locale)}</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">{pickText(step.description, locale)}</p>
      {step.slug === "anabin-file" ? (
        <Link
          href="/student/anabin?from=anabin-file"
          className="mt-4 inline-flex min-h-10 items-center rounded-[10px] bg-primary px-4 text-sm font-semibold text-on-primary"
        >
          {parcours.openAnabinFile}
        </Link>
      ) : null}
      {step.slug === "choose-university" ? (
        <Link
          href="/student/universities"
          className="mt-4 inline-flex min-h-10 items-center rounded-[10px] bg-primary px-4 text-sm font-semibold text-on-primary"
        >
          {parcours.openUniversityChoice}
        </Link>
      ) : null}

      <div className="mt-6 grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="grid gap-4">
          {!editable && progress.result.institutionName ? (
            <section className="rounded-[20px] border border-line bg-surface p-5 text-sm text-ink">
              <p className="text-xs font-semibold tracking-[0.14em] text-muted uppercase">{parcours.anabinStatus}</p>
              <p className="mt-2 font-semibold">{progress.result.institutionName}</p>
              <p className="mt-2 text-lg font-bold text-ink">{progress.result.institutionStatus}</p>
              {pickText(progress.result.message, locale) ? (
                <p className="mt-2 text-muted">{pickText(progress.result.message, locale)}</p>
              ) : null}
            </section>
          ) : null}
          {progress.status === "blocked" ? (
            <section className="rounded-[20px] border border-line bg-surface p-5 text-sm text-ink">
              <p>{pickText(progress.result.message, locale)}</p>
              {progress.result.linkUrl ? (
                <a className="mt-2 inline-block font-semibold text-primary" href={progress.result.linkUrl} target="_blank" rel="noreferrer">
                  {pickText(progress.result.linkLabel, locale) || progress.result.linkUrl}
                </a>
              ) : null}
              {progress.result.showContact ? (
                <p className="mt-2">
                  <a className="font-semibold text-primary" href={`mailto:${progress.result.contactEmail || payload.contactEmail}`}>
                    {parcours.contactAdmin}
                  </a>
                </p>
              ) : null}
            </section>
          ) : null}

          <form onSubmit={onSubmit} className="grid gap-4">
            {(grouped ? sections : [{ key: "all", title: "", fields: step.fields }]).map((section) => {
              const open = !grouped || openSection === section.key;
              const visibleFields = section.fields.filter((field) => fieldVisible(field, answers));
              if (visibleFields.length === 0) return null;
              const cardClass = grouped ? "rounded-[16px] border border-line bg-page p-4" : "rounded-[20px] border border-line bg-surface p-5";
              return (
                <section key={section.key} className={grouped ? "overflow-hidden rounded-[20px] border border-line bg-surface" : "grid gap-4"}>
                  {grouped && section.title ? (
                    <button
                      type="button"
                      className="flex w-full items-center justify-between gap-3 px-5 py-4 text-start"
                      onClick={() => setOpenSection((current) => (current === section.key ? "" : section.key))}
                    >
                      <span className="text-base font-bold text-ink">{section.title}</span>
                      <span className="text-lg text-muted">{open ? "−" : "+"}</span>
                    </button>
                  ) : null}
                  {open ? (
                    <div className={grouped ? "grid gap-4 border-t border-line px-4 py-4 md:px-5" : "grid gap-4"}>
                      {visibleFields.map((field) => {
                        const label = pickText(field.label, locale);
                        const help = pickText(field.help, locale);
                        const fromSettings = Boolean(field.fillFrom);

                        if (field.type === "anabin") {
                          if (!editable) return null;
                          if (answers[field.key] && selected) {
                            return (
                              <section key={field.id} className={cardClass}>
                                <p className="text-sm font-semibold text-ink">{selected.name}</p>
                                <p className="mt-1 text-xs text-muted">
                                  {parcours.anabinStatus}: {selected.status || parcours.statusMissing}
                                </p>
                                <button
                                  type="button"
                                  className="mt-3 text-sm font-semibold text-primary"
                                  onClick={() => {
                                    setAnswers((current) => ({ ...current, [field.key]: "" }));
                                    setQuery("");
                                  }}
                                >
                                  {parcours.changeUniversity}
                                </button>
                              </section>
                            );
                          }
                          return (
                            <section key={field.id} className={cardClass}>
                              <h2 className="text-base font-bold text-ink">
                                {label}
                                <RequiredMark required={isRequired(field)} />
                              </h2>
                              <label className="mt-3 block text-xs font-semibold text-ink">
                                {parcours.searchUniversity}
                                <input
                                  value={query}
                                  onChange={(event) => setQuery(event.target.value)}
                                  placeholder={pickText(field.placeholder, locale)}
                                  className={inputClass}
                                />
                              </label>
                              <div className="mt-4 grid max-h-[28rem] gap-3 overflow-y-auto sm:grid-cols-2">
                                {matches.map((item) => (
                                  <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => {
                                      setAnswers((current) => ({ ...current, [field.key]: item.id }));
                                      setQuery("");
                                    }}
                                    className="rounded-[16px] border border-line bg-page px-4 py-3 text-start hover:bg-chip"
                                  >
                                    <span className="block text-sm font-semibold text-ink">{item.name}</span>
                                    <span className="mt-1 block text-xs text-muted">{item.city || item.acronym}</span>
                                    <span className="mt-2 inline-flex rounded-full bg-surface px-2 py-1 text-xs font-semibold text-ink">
                                      {parcours.anabinStatus}: {item.status || parcours.statusMissing}
                                    </span>
                                  </button>
                                ))}
                              </div>
                              {matches.length === 0 ? <p className="mt-3 text-sm text-muted">{parcours.noUniversity}</p> : null}
                            </section>
                          );
                        }

                        if (field.type === "checkbox") {
                          return (
                            <section key={field.id} className={cardClass}>
                              <label className="flex items-start gap-3 text-sm text-ink">
                                <input
                                  type="checkbox"
                                  className="mt-1"
                                  checked={answers[field.key] === "true"}
                                  disabled={!editable}
                                  required={isRequired(field)}
                                  onChange={(event) =>
                                    setAnswers((current) => ({ ...current, [field.key]: event.target.checked ? "true" : "false" }))
                                  }
                                />
                                <span>
                                  {label}
                                  <RequiredMark required={isRequired(field)} />
                                </span>
                              </label>
                            </section>
                          );
                        }

                        if (field.type === "radio" || field.type === "select") {
                          return (
                            <fieldset key={field.id} className={cardClass}>
                              <legend className="px-1 text-xs font-semibold text-ink">
                                {label}
                                <RequiredMark required={isRequired(field)} />
                              </legend>
                              <div className="mt-2 grid gap-2">
                                {field.options.map((option) => (
                                  <label key={option.id} className="flex items-center gap-2 text-sm text-ink">
                                    <input
                                      type="radio"
                                      name={field.key}
                                      required={isRequired(field)}
                                      checked={answers[field.key] === option.value}
                                      disabled={!editable}
                                      onChange={() => setAnswers((current) => ({ ...current, [field.key]: option.value }))}
                                    />
                                    {pickText(option.label, locale)}
                                  </label>
                                ))}
                              </div>
                            </fieldset>
                          );
                        }

                        if (field.type === "file") {
                          const ids = (answers[field.key] ?? "").split(",").filter(Boolean);
                          return (
                            <div key={field.id} className={cardClass}>
                              <p className="text-xs font-semibold text-ink">
                                {label}
                                <RequiredMark required={isRequired(field)} />
                              </p>
                              {help ? <p className="mt-1 text-xs text-muted">{help}</p> : null}
                              {editable ? (
                                <input
                                  type="file"
                                  multiple
                                  accept="application/pdf,image/jpeg,image/png,image/webp"
                                  className="mt-2 text-sm"
                                  onChange={(event) => {
                                    void onUpload(field.key, event.target.files);
                                    event.target.value = "";
                                  }}
                                />
                              ) : null}
                              <ul className="mt-2 space-y-1 text-sm">
                                {files
                                  .filter((file) => ids.includes(file.id) || file.fieldKey === field.key)
                                  .map((file) => (
                                    <li key={file.id}>
                                      <a className="font-semibold text-primary" href={`/backend/student/parcours/files/${file.id}?download=1`}>
                                        {file.fileName}
                                      </a>
                                    </li>
                                  ))}
                              </ul>
                            </div>
                          );
                        }

                        return (
                          <label key={field.id} className={`block text-xs font-semibold text-ink ${cardClass}`}>
                            {label}
                            <RequiredMark required={isRequired(field)} />
                            {fromSettings ? <span className="mt-1 block text-xs font-normal text-muted">{parcours.fromSettings}</span> : null}
                            {field.type === "textarea" ? (
                              <textarea
                                value={answers[field.key] ?? ""}
                                disabled={!editable}
                                required={isRequired(field)}
                                onChange={(event) => setAnswers((current) => ({ ...current, [field.key]: event.target.value }))}
                                className={inputClass}
                              />
                            ) : (
                              <input
                                value={answers[field.key] ?? ""}
                                disabled={!editable}
                                required={isRequired(field)}
                                type={field.type === "date" ? "date" : "text"}
                                onChange={(event) => setAnswers((current) => ({ ...current, [field.key]: event.target.value }))}
                                className={inputClass}
                              />
                            )}
                          </label>
                        );
                      })}
                    </div>
                  ) : null}
                </section>
              );
            })}

            {error ? <p className="text-sm text-ink">{error}</p> : null}
            {editable ? (
              <button
                type="submit"
                disabled={pending}
                className="inline-flex min-h-11 items-center justify-center rounded-[10px] bg-primary px-4 text-sm font-semibold text-on-primary disabled:opacity-50"
              >
                {pending
                  ? parcours.submitting
                  : progress.status === "changes_requested" || progress.status === "completed" || progress.status === "submitted" || progress.status === "blocked"
                    ? parcours.saveChanges
                    : parcours.submit}
              </button>
            ) : null}
          </form>
        </div>

        <aside className="grid gap-4">
          <section className="rounded-[20px] border border-line bg-surface p-5">
            <p className="text-xs font-semibold tracking-[0.14em] text-muted uppercase">{parcours.stepStatus}</p>
            <p className="mt-2 text-xl font-bold text-ink">{parcours.status[progress.status]}</p>
            {!editable ? <p className="mt-2 text-sm text-muted">{parcours.reviewHint}</p> : null}
            {progress.status === "changes_requested" && progress.comment ? (
              <p className="mt-3 rounded-2xl bg-surface-muted px-4 py-3 text-sm text-ink">{progress.comment}</p>
            ) : null}
            {pickText(step.statusNote, locale) ? (
              <div className="mt-4 border-t border-line pt-4">
                <p className="text-xs font-semibold tracking-[0.14em] text-muted uppercase">{parcours.statusNoteTitle}</p>
                <StatusNote text={pickText(step.statusNote, locale)} />
              </div>
            ) : null}
          </section>

          {step.helpUrl ? (
            <section className="rounded-[20px] border border-line bg-surface p-5">
              <p className="text-xs font-semibold tracking-[0.14em] text-muted uppercase">{parcours.helpLink}</p>
              <a
                href={step.helpUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-block break-all text-sm font-semibold text-primary"
              >
                {step.helpUrl}
              </a>
            </section>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
