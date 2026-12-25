"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLanguage } from "@/components/language/LanguageProvider";
import DynamicForm from "@/components/forms/DynamicForm";
import { api, ApiError } from "@/lib/api";
import { phoneCountryKey, pickText, type FormDefinition, type StoredFile } from "@/lib/forms";
import StudentJourney, {
  StepBadgeIcon,
  StepStrip,
  useStudentSteps,
} from "@/components/dashboard/student/StudentJourney";

function withDefaults(form: FormDefinition, values: Record<string, string>) {
  const next = { ...values };
  let country = "TN";
  for (const field of form.fields) {
    if (field.type === "country") {
      if (!next[field.key]) next[field.key] = "TN";
      country = next[field.key] || country;
    }
  }
  for (const field of form.fields) {
    if (field.type === "phone" && !next[phoneCountryKey(field.key)]) {
      next[phoneCountryKey(field.key)] = country;
    }
  }
  return next;
}

type StepPayload = {
  form: FormDefinition;
  values: Record<string, string>;
  index: number;
  total: number;
  previousId: string | null;
  nextId: string | null;
  complete: boolean;
  files?: StoredFile[];
};

export default function StudentStepPage({ formId }: { formId: string }) {
  const router = useRouter();
  const { locale, dictionary } = useLanguage();
  const copy = dictionary.dashboard;
  const studentSteps = useStudentSteps();
  const steps = studentSteps?.steps ?? [];
  const [step, setStep] = useState<StepPayload | null>(null);
  const [loadedFormId, setLoadedFormId] = useState<string | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [files, setFiles] = useState<StoredFile[]>([]);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [pending, setPending] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const stepReady = Boolean(step) && loadedFormId === formId;

  useEffect(() => {
    let cancelled = false;

    api<StepPayload>(`/student/forms/${formId}`)
      .then((result) => {
        if (cancelled) return;
        setStep(result);
        setValues(withDefaults(result.form, result.values || {}));
        setFiles(result.files || []);
        setError("");
        setStatus("");
        setLoadedFormId(formId);
      })
      .catch((caught) => {
        if (cancelled) return;
        const code = caught instanceof ApiError ? caught.code : "REQUEST_FAILED";
        setStep(null);
        setValues({});
        setFiles([]);
        setError(copy.errors[code as keyof typeof copy.errors] || copy.errors.REQUEST_FAILED);
        setStatus("");
        setLoadedFormId(formId);
      });

    return () => {
      cancelled = true;
    };
  }, [copy.errors, formId]);

  async function save(goNext: boolean) {
    if (!step || loadedFormId !== formId) return;
    setPending(true);
    setError("");
    setStatus("");

    try {
      const result = await api<{ complete: boolean; nextId: string | null }>(`/student/forms/${formId}`, {
        method: "PUT",
        body: JSON.stringify({ values }),
      });
      setStatus(copy.saved);
      studentSteps?.refreshSteps();
      if (goNext) {
        if (!result.complete) {
          setError(copy.forms.completeRequired);
          return;
        }
        router.push(result.nextId ? `/student/forms/${result.nextId}` : "/student");
        router.refresh();
      }
    } catch (caught) {
      const code = caught instanceof ApiError ? caught.code : "REQUEST_FAILED";
      setError(copy.errors[code as keyof typeof copy.errors] || copy.errors.REQUEST_FAILED);
    } finally {
      setPending(false);
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void save(true);
  }

  useEffect(() => {
    if (!stepReady) return;
    if (!window.location.pathname.startsWith("/student/forms/")) return;

    const frame = window.requestAnimationFrame(() => {
      const form = formRef.current;
      if (!form) return;
      const scroller = form.closest(".page-scroll");
      if (scroller instanceof HTMLElement) {
        const formTop = form.getBoundingClientRect().top;
        const scrollerTop = scroller.getBoundingClientRect().top;
        scroller.scrollTo({
          top: Math.max(0, scroller.scrollTop + (formTop - scrollerTop) - 16),
          behavior: "smooth",
        });
        return;
      }
      form.scrollIntoView({ behavior: "smooth", block: "start" });
    });

    return () => window.cancelAnimationFrame(frame);
  }, [formId, stepReady]);

  if (!stepReady || !step) {
    return (
      <p className="text-sm text-muted">
        {loadedFormId === formId ? error || copy.loading : copy.loading}
      </p>
    );
  }

  return (
    <StudentJourney steps={steps} activeId={formId}>
      <form
        id="student-form"
        ref={formRef}
        className="scroll-mt-24 rounded-2xl border border-line bg-surface p-5 shadow-[0_4px_15px_rgba(35,58,44,0.04)] md:p-6"
        onSubmit={onSubmit}
      >
        <StepStrip steps={steps} activeId={formId} />
        <div className="mb-6 flex items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-chip text-primary">
            <StepBadgeIcon index={step.index} className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[11px] font-bold tracking-[0.16em] text-muted uppercase" dir={locale === "ar" ? "rtl" : "ltr"}>
              {copy.stepProgress
                .replace("{index}", `\u2068${step.index}\u2069`)
                .replace("{total}", `\u2068${step.total}\u2069`)}
            </p>
            <h2 className="mt-1 text-[21px] font-bold tracking-[-0.03em] text-ink">
              {pickText(step.form.title, locale)}
            </h2>
            <p className="mt-1 text-xs leading-5 text-muted">{pickText(step.form.description, locale)}</p>
          </div>
        </div>

        <DynamicForm
          fields={step.form.fields}
          values={values}
          onChange={setValues}
          formId={formId}
          files={files}
          onFilesChange={setFiles}
        />
        {error ? <p className="mt-4 text-sm text-ink">{error}</p> : null}
        {status ? <p className="mt-4 text-sm text-highlight">{status}</p> : null}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
          {step.previousId ? (
            <Link
              href={`/student/forms/${step.previousId}`}
              className="rounded-[9px] border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-ink"
            >
              {locale === "ar" ? `${copy.forms.previous} →` : `← ${copy.forms.previous}`}
            </Link>
          ) : (
            <Link
              href="/student"
              className="rounded-[9px] border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-ink"
            >
              {locale === "ar" ? `${copy.forms.previous} →` : `← ${copy.forms.previous}`}
            </Link>
          )}
          <button
            type="submit"
            disabled={pending}
            className="rounded-[9px] bg-primary px-4 py-2.5 text-sm font-semibold text-on-primary disabled:opacity-70"
          >
            {pending
              ? copy.saving
              : locale === "ar"
                ? `← ${copy.forms.saveContinue}`
                : `${copy.forms.saveContinue} →`}
          </button>
        </div>
      </form>
    </StudentJourney>
  );
}
