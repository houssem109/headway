"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/components/language/LanguageProvider";
import { api, ApiError } from "@/lib/api";
import { pickText, type LocalizedText } from "@/lib/forms";
import type { ProcedureStep, StepFileMeta, StudentStepProgress } from "@/lib/parcours";

type QueueItem = {
  studentId: string;
  stepId: string;
  studentName: string;
  studentEmail: string;
  stepTitle: LocalizedText;
  submittedAt: string | null;
};

type Submission = {
  student: { id: string; email: string; fullName: string };
  step: ProcedureStep;
  progress: StudentStepProgress;
  files: StepFileMeta[];
};

export default function AdminVerification() {
  const { locale, dictionary } = useLanguage();
  const copy = dictionary.dashboard;
  const parcours = copy.parcours;
  const [items, setItems] = useState<QueueItem[]>([]);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Submission | null>(null);
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");

  function loadQueue() {
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    api<{ items: QueueItem[] }>(`/admin/parcours/queue?${params.toString()}`)
      .then((result) => setItems(result.items))
      .catch((caught) => {
        const code = caught instanceof ApiError ? caught.code : "REQUEST_FAILED";
        setError(copy.errors[code as keyof typeof copy.errors] || copy.errors.REQUEST_FAILED);
      });
  }

  useEffect(() => {
    loadQueue();
    // Search reloads from the button so typing does not refetch on every key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function open(item: QueueItem) {
    const result = await api<Submission>(`/admin/parcours/submissions/${item.studentId}/${item.stepId}`);
    setSelected(result);
    setComment("");
  }

  return (
    <div className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-[320px_1fr]">
      <section className="rounded-[24px] border border-line bg-surface p-4">
        <h1 className="text-2xl font-bold text-ink">{parcours.queueTitle}</h1>
        <div className="mt-4 flex gap-2">
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={parcours.search}
            className="w-full rounded-2xl border border-line bg-page px-3 py-2 text-sm"
          />
          <button type="button" onClick={loadQueue} className="rounded-2xl bg-primary px-3 text-sm font-semibold text-on-primary">
            {parcours.filter}
          </button>
        </div>
        <ul className="mt-4 grid gap-2">
          {items.map((item) => (
            <li key={`${item.studentId}-${item.stepId}`}>
              <button type="button" onClick={() => void open(item)} className="w-full rounded-2xl border border-line px-3 py-3 text-start">
                <span className="block text-sm font-semibold text-ink">{item.studentName || item.studentEmail}</span>
                <span className="mt-1 block text-xs text-muted">{pickText(item.stepTitle, locale)}</span>
                <span className="mt-1 block text-xs text-muted">{item.submittedAt ? new Date(item.submittedAt).toLocaleString() : ""}</span>
              </button>
            </li>
          ))}
          {items.length === 0 ? <li className="text-sm text-muted">{parcours.emptyQueue}</li> : null}
        </ul>
      </section>

      <section className="rounded-[24px] border border-line bg-surface p-5">
        {error ? <p className="text-sm text-ink">{error}</p> : null}
        {!selected ? <p className="text-sm text-muted">{parcours.pickSubmission}</p> : null}
        {selected ? (
          <div>
            <h2 className="text-xl font-bold text-ink">{selected.student.fullName || selected.student.email}</h2>
            <p className="mt-1 text-sm text-muted">{pickText(selected.step.title, locale)}</p>
            <dl className="mt-4 grid gap-2 text-sm">
              {Object.entries(selected.progress.answers).map(([key, value]) => (
                <div key={key}>
                  <dt className="font-semibold text-ink">{key}</dt>
                  <dd className="text-muted">{value}</dd>
                </div>
              ))}
            </dl>
            <ul className="mt-4 grid gap-2">
              {selected.files.map((file) => (
                <li key={file.id} className="flex flex-wrap gap-3 text-sm">
                  <a className="font-semibold text-primary" href={`/backend/admin/parcours/files/${file.id}`} target="_blank" rel="noreferrer">
                    {parcours.viewFile}: {file.fileName}
                  </a>
                  <a className="font-semibold text-primary" href={`/backend/admin/parcours/files/${file.id}?download=1`}>
                    {parcours.downloadFile}
                  </a>
                </li>
              ))}
            </ul>
            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                className="rounded-[10px] bg-primary px-4 py-2 text-sm font-semibold text-on-primary"
                onClick={() =>
                  void api(`/admin/parcours/submissions/${selected.student.id}/${selected.step.id}/verify`, { method: "POST" }).then(() => {
                    setSelected(null);
                    loadQueue();
                  })
                }
              >
                {parcours.verify}
              </button>
            </div>
            <label className="mt-4 block text-sm font-semibold text-ink">
              {parcours.changeComment}
              <textarea
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                className="mt-2 min-h-24 w-full rounded-2xl border border-line bg-page px-3 py-2 text-sm font-normal"
              />
            </label>
            <button
              type="button"
              className="mt-3 rounded-[10px] border border-line px-4 py-2 text-sm font-semibold text-ink"
              onClick={() =>
                void api(`/admin/parcours/submissions/${selected.student.id}/${selected.step.id}/changes`, {
                  method: "POST",
                  body: JSON.stringify({ comment }),
                })
                  .then(() => {
                    setSelected(null);
                    loadQueue();
                  })
                  .catch((caught) => {
                    const code = caught instanceof ApiError ? caught.code : "REQUEST_FAILED";
                    setError(copy.errors[code as keyof typeof copy.errors] || copy.errors.REQUEST_FAILED);
                  })
              }
            >
              {parcours.requestChanges}
            </button>
          </div>
        ) : null}
      </section>
    </div>
  );
}
