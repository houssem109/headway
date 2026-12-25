"use client";

import { useLanguage } from "@/components/language/LanguageProvider";
import StudentProfileForm from "@/components/dashboard/student/StudentProfileForm";
import { useDashboardSession } from "@/components/dashboard/useDashboardSession";

export default function StudentSettingsPage() {
  const { dictionary } = useLanguage();
  const { user, refresh } = useDashboardSession("student");
  const copy = dictionary.dashboard;

  if (!user) {
    return null;
  }

  return (
    <div className="mx-auto max-w-3xl">
      <p className="text-xs font-semibold tracking-[0.18em] text-highlight uppercase">
        {copy.nav.settings}
      </p>
      <h1 className="mt-3 text-3xl font-bold text-ink">{copy.profileForm.settingsTitle}</h1>
      <p className="mt-2 text-sm leading-6 text-muted">{copy.profileForm.settingsText}</p>
      <section className="mt-6 rounded-2xl border border-line bg-surface p-5 shadow-[0_4px_15px_#233a2c04] md:p-6">
        <h2 className="text-xl font-bold text-ink">{copy.profileForm.profileTitle}</h2>
        <StudentProfileForm user={user} onSaved={() => refresh()} showEmail />
      </section>
    </div>
  );
}
