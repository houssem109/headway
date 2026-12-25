"use client";

import { useLanguage } from "@/components/language/LanguageProvider";
import StudentJourney, { useStudentSteps } from "@/components/dashboard/student/StudentJourney";
import StudentStepPage from "@/components/dashboard/student/StudentStepPage";

export default function StudentDashboard() {
  const { dictionary } = useLanguage();
  const copy = dictionary.dashboard;
  const studentSteps = useStudentSteps();
  const steps = studentSteps?.steps ?? [];
  const loaded = studentSteps?.loaded ?? false;

  const nextStep =
    steps.find((step) => step.unlocked && !step.complete) || steps.find((step) => step.unlocked);

  if (!loaded) {
    return <p className="text-sm text-muted">{copy.loading}</p>;
  }

  if (!nextStep) {
    return (
      <StudentJourney steps={steps}>
        <section className="rounded-2xl border border-line bg-surface p-5 shadow-[0_4px_15px_rgba(35,58,44,0.04)] md:p-6">
          <p className="text-sm text-muted">{copy.forms.noForms}</p>
        </section>
      </StudentJourney>
    );
  }

  return <StudentStepPage formId={nextStep.id} />;
}
