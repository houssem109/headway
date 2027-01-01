"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/components/language/LanguageProvider";
import StudentProfileForm from "@/components/dashboard/student/StudentProfileForm";
import { useDashboardSession } from "@/components/dashboard/useDashboardSession";
import { api, ApiError } from "@/lib/api";

export default function AdminSettings() {
  const { dictionary } = useLanguage();
  const { user, refresh } = useDashboardSession("admin");
  const copy = dictionary.dashboard;
  const parcours = copy.parcours;
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    api<{ contactEmail: string; contactPhone: string }>("/admin/parcours/steps")
      .then((result) => {
        setContactEmail(result.contactEmail);
        setContactPhone(result.contactPhone);
      })
      .catch((caught) => {
        const code = caught instanceof ApiError ? caught.code : "REQUEST_FAILED";
        setError(copy.errors[code as keyof typeof copy.errors] || copy.errors.REQUEST_FAILED);
      });
  }, [copy.errors]);

  async function saveContact() {
    setPending(true);
    setError("");
    setStatus("");
    try {
      await api("/admin/parcours/settings", {
        method: "PUT",
        body: JSON.stringify({ contactEmail, contactPhone }),
      });
      setStatus(parcours.saved);
    } catch (caught) {
      const code = caught instanceof ApiError ? caught.code : "REQUEST_FAILED";
      setError(copy.errors[code as keyof typeof copy.errors] || copy.errors.REQUEST_FAILED);
    } finally {
      setPending(false);
    }
  }

  if (!user) {
    return null;
  }

  return (
    <div className="mx-auto max-w-3xl">
      <p className="text-[11px] font-bold tracking-[0.16em] text-muted uppercase">{copy.nav.settings}</p>
      <h1 className="mt-2 text-[2rem] font-bold tracking-[-0.04em] text-ink">{copy.profileForm.settingsTitle}</h1>
      <p className="mt-2 text-sm leading-6 text-muted">{copy.profileForm.settingsText}</p>
      <section className="mt-6 rounded-2xl border border-line bg-surface p-5 shadow-[0_4px_15px_rgba(35,58,44,0.04)] md:p-6">
        <h2 className="text-xl font-bold text-ink">{copy.profileForm.profileTitle}</h2>
        <StudentProfileForm
          user={user}
          onSaved={() => refresh()}
          showEmail
          formPath="/admin/profile-form"
          savePath="/admin/profile"
        />
      </section>
      <section className="mt-6 rounded-2xl border border-line bg-surface p-5 shadow-[0_4px_15px_rgba(35,58,44,0.04)] md:p-6">
        <h2 className="text-xl font-bold text-ink">{copy.nav.contact}</h2>
        <p className="mt-2 text-sm leading-6 text-muted">{parcours.adminSettingsText}</p>
        <label className="mt-4 block text-sm font-semibold text-ink">
          {parcours.contactEmail}
          <input
            value={contactEmail}
            onChange={(event) => setContactEmail(event.target.value)}
            className="mt-2 w-full rounded-2xl border border-line bg-page px-3 py-2 text-sm font-normal"
          />
        </label>
        <label className="mt-4 block text-sm font-semibold text-ink">
          {parcours.contactPhone}
          <input
            value={contactPhone}
            onChange={(event) => setContactPhone(event.target.value)}
            className="mt-2 w-full rounded-2xl border border-line bg-page px-3 py-2 text-sm font-normal"
          />
        </label>
        {error ? <p className="mt-3 text-sm text-[#9b3a32]">{error}</p> : null}
        {status ? <p className="mt-3 text-sm font-semibold text-primary">{status}</p> : null}
        <button
          type="button"
          disabled={pending}
          className="mt-4 inline-flex min-h-10 items-center rounded-[10px] bg-primary px-4 text-sm font-semibold text-on-primary disabled:opacity-60"
          onClick={() => void saveContact()}
        >
          {parcours.saveEmail}
        </button>
      </section>
    </div>
  );
}
