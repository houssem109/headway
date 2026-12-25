"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/components/language/LanguageProvider";
import { useDashboardSession } from "@/components/dashboard/useDashboardSession";
import {
  StudentApplicationIntro,
  StudentApplicationWorkspace,
  StudentJourneyHero,
} from "@/components/dashboard/student/StudentApplicationChrome";
import StudentStepPage from "@/components/dashboard/student/StudentStepPage";
import { studentProgress } from "@/components/dashboard/student/studentProgress";
import { api } from "@/lib/api";
import type { StudentStepSummary } from "@/lib/forms";

export default function StudentDashboard() {
  const { dictionary } = useLanguage();
  const { user } = useDashboardSession("student");
  const copy = dictionary.dashboard;
  const [steps, setSteps] = useState<StudentStepSummary[] | null>(null);

  useEffect(() => {
    if (!user?.profileComplete) return;
    api<{ steps: StudentStepSummary[] }>("/student/forms")
      .then((result) => setSteps(result.steps))
      .catch(() => setSteps([]));
  }, [user?.profileComplete]);

  if (!steps) {
    return <p className="text-sm text-muted">{copy.loading}</p>;
  }

  const currentStep =
    steps.find((step) => step.unlocked && !step.complete) ||
    [...steps].reverse().find((step) => step.unlocked) ||
    steps[0];

  if (currentStep) {
    return <StudentStepPage formId={currentStep.id} />;
  }

  const { ready } = studentProgress(steps);

  return (
    <div className="mx-auto max-w-[1500px]">
      <StudentApplicationIntro ready={ready} />
      <StudentJourneyHero steps={steps} />
      <StudentApplicationWorkspace steps={steps}>
        <section className="rounded-2xl border border-line bg-surface p-5 shadow-[0_4px_15px_#233a2c04] md:p-6">
          <p className="text-sm text-muted">{copy.forms.noForms}</p>
        </section>
      </StudentApplicationWorkspace>
    </div>
  );
}
