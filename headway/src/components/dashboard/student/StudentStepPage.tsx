"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLanguage } from "@/components/language/LanguageProvider";
import DynamicForm from "@/components/forms/DynamicForm";
import { api, ApiError } from "@/lib/api";
import { phoneCountryKey, pickText, type FormDefinition } from "@/lib/forms";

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
    <div className="mx-auto max-w-4xl">
      <p className="text-xs font-semibold tracking-[0.18em] text-highlight uppercase">
        {copy.stepLabel} {step.index} / {step.total}
      </p>
      <h1 className="mt-3 text-3xl font-bold text-ink">{pickText(step.form.title, locale)}</h1>
      <p className="mt-2 text-sm leading-6 text-muted">{pickText(step.form.description, locale)}</p>

      <form className="mt-6 rounded-[28px] border border-line bg-surface p-5 md:p-7" onSubmit={onSubmit}>
        <DynamicForm fields={step.form.fields} values={values} onChange={setValues} />
        {error ? <p className="mt-4 text-sm text-ink">{error}</p> : null}
        {status ? <p className="mt-4 text-sm text-highlight">{status}</p> : null}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          {step.previousId ? (
            <Link
              href={`/student/forms/${step.previousId}`}
              className="rounded-full border border-line px-5 py-3 text-sm font-semibold text-ink"
            >
              {copy.forms.previous}
            </Link>
          ) : (
            <Link href="/student" className="rounded-full border border-line px-5 py-3 text-sm font-semibold text-ink">
              {copy.forms.previous}
            </Link>
          )}
          <button
            type="submit"
            disabled={pending}
            className="rounded-full bg-primary px-5 py-3 text-sm font-semibold text-on-primary disabled:opacity-70"
          >
            {pending ? copy.saving : copy.forms.saveContinue}
          </button>
        </div>
      </form>
    </div>
  );
}
