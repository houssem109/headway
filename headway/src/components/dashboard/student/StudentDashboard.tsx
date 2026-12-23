"use client";

import { useLanguage } from "@/components/language/LanguageProvider";
import { useDashboardSession } from "@/components/dashboard/useDashboardSession";

export default function StudentDashboard() {
  const { dictionary } = useLanguage();
  const { user } = useDashboardSession("student");
  const copy = dictionary.dashboard;

  return (
    <div className="mx-auto max-w-4xl">
      <p className="text-xs font-semibold tracking-[0.18em] text-highlight uppercase">
        {copy.studentEyebrow}
      </p>
      <h1 className="mt-3 text-3xl font-bold text-ink md:text-4xl">
        {user?.fullName ? copy.welcome.replace("{name}", user.fullName) : copy.studentTitle}
      </h1>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">{copy.studentSubtitle}</p>
    </div>
  );
}
