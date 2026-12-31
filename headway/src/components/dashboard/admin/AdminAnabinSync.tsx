"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/components/language/LanguageProvider";
import { api, ApiError } from "@/lib/api";
import { formatSyncedAt } from "@/lib/anabin";

type SyncStatus = {
  lastSyncedAt: string | null;
  status: string;
  lastError: string;
  counts: { degrees: number; institutions: number; bac: number };
};

export default function AdminAnabinSync() {
  const { locale, dictionary } = useLanguage();
  const copy = dictionary.anabin;
  const [status, setStatus] = useState<SyncStatus | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const syncedLabel = status?.lastSyncedAt
    ? formatSyncedAt(status.lastSyncedAt, locale)
    : copy.notSynced;

  function load() {
    api<SyncStatus>("/api/anabin/sync")
      .then(setStatus)
      .catch((caught) => {
        const code = caught instanceof ApiError ? caught.code : "REQUEST_FAILED";
        setError(copy.errors[code as keyof typeof copy.errors] || copy.errors.REQUEST_FAILED);
      });
  }

  useEffect(() => {
    load();
  }, []);

  async function syncNow() {
    setBusy(true);
    setError("");
    try {
      const result = await api<SyncStatus>("/api/anabin/sync", { method: "POST" });
      setStatus(result);
    } catch (caught) {
      const code = caught instanceof ApiError ? caught.code : "REQUEST_FAILED";
      setError(copy.errors[code as keyof typeof copy.errors] || copy.errors.REQUEST_FAILED);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <p className="text-xs font-semibold tracking-[0.18em] text-highlight uppercase">{copy.adminEyebrow}</p>
      <h1 className="mt-3 text-3xl font-bold text-ink">{copy.adminTitle}</h1>
      <p className="mt-2 text-sm leading-6 text-muted">{copy.adminText}</p>
      {error ? <p className="mt-4 rounded-2xl bg-surface-muted px-4 py-3 text-sm">{error}</p> : null}
      <section className="mt-6 rounded-[24px] border border-line bg-surface p-5">
        <p className="text-sm text-muted">
          {copy.lastSynced}: <span dir="ltr">{status ? syncedLabel : copy.loading}</span>
        </p>
        <p className="mt-2 text-sm text-ink">
          {copy.statusLabel}: {status?.status || copy.loading}
        </p>
        <p className="mt-2 text-sm text-muted">
          <span dir="ltr">{status?.counts.degrees ?? 0}</span> {copy.tabs.degrees} ·{" "}
          <span dir="ltr">{status?.counts.institutions ?? 0}</span> {copy.tabs.institutions} ·{" "}
          <span dir="ltr">{status?.counts.bac ?? 0}</span> {copy.tabs.bac}
        </p>
        {status?.lastError ? <p className="mt-3 text-sm text-[#8a2d24]">{status.lastError}</p> : null}
        <button
          type="button"
          onClick={syncNow}
          disabled={busy}
          className="mt-5 inline-flex min-h-11 items-center rounded-[10px] bg-primary px-4 text-sm font-semibold text-on-primary disabled:opacity-60"
        >
          {busy ? copy.syncing : copy.syncNow}
        </button>
      </section>
    </div>
  );
}
