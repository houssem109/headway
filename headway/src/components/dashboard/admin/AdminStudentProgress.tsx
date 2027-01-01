"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useLanguage } from "@/components/language/LanguageProvider";
import { api, ApiError } from "@/lib/api";
import { pickText, type LocalizedText } from "@/lib/forms";

type ProgressItem = {
  id: string;
  email: string;
  fullName: string;
  currentStepTitle: LocalizedText;
  status: string;
  updatedAt: string | null;
  completed: number;
  total: number;
};

export default function AdminStudentProgress() {
  const { locale, dictionary } = useLanguage();
  const copy = dictionary.dashboard;
  const parcours = copy.parcours;
  const [items, setItems] = useState<ProgressItem[]>([]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  function load() {
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (status) params.set("status", status);
    api<{ items: ProgressItem[] }>(`/admin/parcours/progress?${params.toString()}`)
      .then((result) => setItems(result.items))
      .catch((caught) => {
        const code = caught instanceof ApiError ? caught.code : "REQUEST_FAILED";
        setError(copy.errors[code as keyof typeof copy.errors] || copy.errors.REQUEST_FAILED);
      });
  }

  useEffect(() => {
    load();
    // Filters reload from the button.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="text-3xl font-bold text-ink">{parcours.progressTitle}</h1>
      <p className="mt-2 text-sm text-muted">{parcours.progressText}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={parcours.search}
          className="min-h-10 rounded-2xl border border-line bg-surface px-3 text-sm"
        />
        <select value={status} onChange={(event) => setStatus(event.target.value)} className="min-h-10 rounded-2xl border border-line bg-surface px-3 text-sm">
          <option value="">{parcours.allStatuses}</option>
          {Object.entries(parcours.status).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <button type="button" onClick={load} className="rounded-2xl bg-primary px-4 text-sm font-semibold text-on-primary">
          {parcours.filter}
        </button>
      </div>
      {error ? <p className="mt-4 text-sm text-ink">{error}</p> : null}
      <div className="mt-4 overflow-x-auto rounded-[24px] border border-line bg-surface">
        <table className="min-w-full text-start text-sm">
          <thead className="bg-surface-muted">
            <tr>
              <th className="px-4 py-3 font-semibold">{copy.table.name}</th>
              <th className="px-4 py-3 font-semibold">{parcours.currentStep}</th>
              <th className="px-4 py-3 font-semibold">{copy.table.status}</th>
              <th className="px-4 py-3 font-semibold">{parcours.lastUpdate}</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id} className="border-t border-line">
                <td className="px-4 py-3">
                  <Link href={`/admin/students/${item.id}`} className="font-semibold text-primary">
                    {item.fullName || item.email}
                  </Link>
                </td>
                <td className="px-4 py-3 text-ink">{pickText(item.currentStepTitle, locale)}</td>
                <td className="px-4 py-3 text-muted">{parcours.status[item.status as keyof typeof parcours.status] || item.status}</td>
                <td className="px-4 py-3 text-muted">{item.updatedAt ? new Date(item.updatedAt).toLocaleString() : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
