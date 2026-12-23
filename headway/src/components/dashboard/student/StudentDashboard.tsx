"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useLanguage } from "@/components/language/LanguageProvider";
import { useDashboardSession } from "@/components/dashboard/useDashboardSession";
import { api } from "@/lib/api";
import { pickText, type StudentStepSummary } from "@/lib/forms";

export default function StudentDashboard() {
  const { locale, dictionary } = useLanguage();
  const { user } = useDashboardSession("student");
  const copy = dictionary.dashboard;
  const [steps, setSteps] = useState<StudentStepSummary[]>([]);

  useEffect(() => {
    if (!user?.profileComplete) return;
    api<{ steps: StudentStepSummary[] }>("/student/forms")
      .then((result) => setSteps(result.steps))
      .catch(() => setSteps([]));
  }, [user?.profileComplete]);

  const nextStep = steps.find((step) => step.unlocked && !step.complete) || steps.find((step) => step.unlocked);

  return (
    <div className="mx-auto max-w-4xl">
      <p className="text-xs font-semibold tracking-[0.18em] text-highlight uppercase">
        {copy.studentEyebrow}
      </p>
      <h1 className="mt-3 text-3xl font-bold text-ink md:text-4xl">
        {user?.fullName ? copy.welcome.replace("{name}", user.fullName) : copy.studentTitle}
      </h1>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">{copy.studentSubtitle}</p>
      {nextStep ? (
        <Link
          href={`/student/forms/${nextStep.id}`}
          className="mt-6 inline-flex rounded-full bg-primary px-5 py-3 text-sm font-semibold text-on-primary"
        >
          {copy.forms.openStep.replace("{title}", pickText(nextStep.title, locale))}
        </Link>
      ) : null}
    </div>
  );
}
