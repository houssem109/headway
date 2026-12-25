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
      <p className="text-[11px] font-bold tracking-[0.16em] text-muted uppercase">
        {copy.nav.settings}
      </p>
      <h1 className="mt-2 text-[2rem] font-bold tracking-[-0.04em] text-ink">{copy.profileForm.settingsTitle}</h1>
      <p className="mt-2 text-sm leading-6 text-muted">{copy.profileForm.settingsText}</p>
      <section className="mt-6 rounded-2xl border border-line bg-surface p-5 shadow-[0_4px_15px_rgba(35,58,44,0.04)] md:p-6">
        <h2 className="text-xl font-bold text-ink">{copy.profileForm.profileTitle}</h2>
        <StudentProfileForm user={user} onSaved={() => refresh()} showEmail />
      </section>
    </div>
  );
}
