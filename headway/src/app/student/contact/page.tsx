"use client";

import { useLanguage } from "@/components/language/LanguageProvider";
import StudentContactForm from "@/components/dashboard/student/StudentContactForm";

export default function StudentContactPage() {
  const { dictionary } = useLanguage();
  const copy = dictionary.dashboard;

  return (
    <div className="mx-auto max-w-3xl">
      <p className="text-[11px] font-bold tracking-[0.16em] text-muted uppercase">{copy.nav.contact}</p>
      <h1 className="mt-2 text-[2rem] font-bold tracking-[-0.04em] text-ink">{copy.contact.title}</h1>
      <p className="mt-2 text-sm leading-6 text-muted">{copy.contact.text}</p>
      <StudentContactForm />
    </div>
  );
}
