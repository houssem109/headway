"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLanguage } from "@/components/language/LanguageProvider";
import DynamicForm from "@/components/forms/DynamicForm";
import { api, ApiError } from "@/lib/api";
import { phoneCountryKey, pickText, type FormDefinition } from "@/lib/forms";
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
};

export default function StudentStepPage({ formId }: { formId: string }) {
  const router = useRouter();
  const { locale, dictionary } = useLanguage();
  const copy = dictionary.dashboard;
  const studentSteps = useStudentSteps();
  const steps = studentSteps?.steps ?? [];
  const [step, setStep] = useState<StepPayload | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    api<StepPayload>(`/student/forms/${formId}`)
      .then((result) => {
        setStep(result);
        setValues(withDefaults(result.form, result.values || {}));
      })
      .catch((caught) => {
        if (caught instanceof ApiError && caught.code === "STEP_LOCKED") {
          router.replace("/student");
          return;
        }
        const code = caught instanceof ApiError ? caught.code : "REQUEST_FAILED";
        setError(copy.errors[code as keyof typeof copy.errors] || copy.errors.REQUEST_FAILED);
      });
  }, [copy.errors, formId, router]);

  async function save(goNext: boolean) {
    if (!step) return;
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

  if (!step) {
    return <p className="text-sm text-muted">{error || copy.loading}</p>;
  }

  return (
    <StudentJourney steps={steps} activeId={formId}>
      <form
        className="rounded-2xl border border-line bg-surface p-5 shadow-[0_4px_15px_rgba(35,58,44,0.04)] md:p-6"
        onSubmit={onSubmit}
      >
        <StepStrip steps={steps} activeId={formId} />
        <div className="mb-6 flex items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-chip text-primary">
            <StepBadgeIcon index={step.index} className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[11px] font-bold tracking-[0.16em] text-muted uppercase">
              {copy.stepLabel} {step.index} {copy.ofWord} {step.total}
            </p>
            <h2 className="mt-1 text-[21px] font-bold tracking-[-0.03em] text-ink">
              {pickText(step.form.title, locale)}
            </h2>
            <p className="mt-1 text-xs leading-5 text-muted">{pickText(step.form.description, locale)}</p>
          </div>
        </div>

        <DynamicForm fields={step.form.fields} values={values} onChange={setValues} />
        {error ? <p className="mt-4 text-sm text-ink">{error}</p> : null}
        {status ? <p className="mt-4 text-sm text-highlight">{status}</p> : null}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
          {step.previousId ? (
            <Link
              href={`/student/forms/${step.previousId}`}
              className="rounded-[9px] border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-ink"
            >
              {copy.forms.previous}
            </Link>
          ) : (
            <Link
              href="/student"
              className="rounded-[9px] border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-ink"
            >
              {copy.forms.previous}
            </Link>
          )}
          <button
            type="submit"
            disabled={pending}
            className="rounded-[9px] bg-primary px-4 py-2.5 text-sm font-semibold text-on-primary disabled:opacity-70"
          >
            {pending ? copy.saving : copy.forms.saveContinue}
          </button>
        </div>
      </form>
    </StudentJourney>
  );
}
