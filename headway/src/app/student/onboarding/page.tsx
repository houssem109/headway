"use client";

import { useLanguage } from "@/components/language/LanguageProvider";
import StudentProfileForm from "@/components/dashboard/student/StudentProfileForm";
import { useDashboardSession } from "@/components/dashboard/useDashboardSession";

export default function StudentOnboardingPage() {
  const { dictionary } = useLanguage();
  const { user } = useDashboardSession("student");
  const copy = dictionary.dashboard.profileForm;

  if (!user) {
    return null;
  }

  return (
    <div className="mx-auto max-w-3xl rounded-2xl border border-line bg-surface p-5 shadow-[0_4px_15px_#233a2c04] md:p-6">
      <p className="text-xs font-semibold tracking-[0.18em] text-highlight uppercase">
        {copy.eyebrow}
      </p>
      <h1 className="mt-3 text-3xl font-bold text-ink">{copy.onboardingTitle}</h1>
      <p className="mt-2 text-sm leading-6 text-muted">{copy.onboardingText}</p>
      <StudentProfileForm
        user={user}
        onSaved={() => {
          window.location.assign("/student");
        }}
      />
    </div>
  );
}
