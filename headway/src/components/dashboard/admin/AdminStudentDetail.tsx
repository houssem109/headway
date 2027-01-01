"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/components/language/LanguageProvider";
import { api, ApiError } from "@/lib/api";
import { pickText } from "@/lib/forms";
import type { ProcedureStep, StepFileMeta, StudentStepProgress } from "@/lib/parcours";

type Detail = {
  student: { id: string; email: string; fullName: string };
  steps: Array<{ step: ProcedureStep; progress: StudentStepProgress; files: StepFileMeta[] }>;
  events: Array<{ id: string; stepId: string; actorRole: string; action: string; comment: string; createdAt: string }>;
};

export default function AdminStudentDetail({ studentId }: { studentId: string }) {
  const { locale, dictionary } = useLanguage();
  const copy = dictionary.dashboard;
  const parcours = copy.parcours;
  const [detail, setDetail] = useState<Detail | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  function load() {
    api<Detail>(`/admin/parcours/students/${studentId}`)
      .then(setDetail)
      .catch((caught) => {
        const code = caught instanceof ApiError ? caught.code : "REQUEST_FAILED";
        setError(copy.errors[code as keyof typeof copy.errors] || copy.errors.REQUEST_FAILED);
      });
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studentId]);

  async function manual(stepId: string, action: "unlock" | "complete") {
    try {
      const result = await api<Detail>(`/admin/parcours/students/${studentId}/steps/${stepId}/${action}`, {
        method: "POST",
        body: JSON.stringify({ note }),
      });
      setDetail(result);
      setNote("");
    } catch (caught) {
      const code = caught instanceof ApiError ? caught.code : "REQUEST_FAILED";
      setError(copy.errors[code as keyof typeof copy.errors] || copy.errors.REQUEST_FAILED);
    }
  }

  if (error && !detail) return <p className="text-sm text-ink">{error}</p>;
  if (!detail) return <p className="text-sm text-muted">{copy.loading}</p>;

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="text-3xl font-bold text-ink">{detail.student.fullName || detail.student.email}</h1>
      <p className="mt-1 text-sm text-muted">{detail.student.email}</p>
      <label className="mt-4 block text-sm font-semibold text-ink">
        {parcours.manualNote}
        <input
          value={note}
          onChange={(event) => setNote(event.target.value)}
          className="mt-2 w-full rounded-2xl border border-line bg-surface px-3 py-2 text-sm font-normal"
        />
      </label>
      {error ? <p className="mt-3 text-sm text-ink">{error}</p> : null}
      <div className="mt-6 grid gap-4">
        {detail.steps.map((item) => (
          <article key={item.step.id} className="rounded-[20px] border border-line bg-surface p-4">
            <h2 className="font-bold text-ink">{pickText(item.step.title, locale)}</h2>
            <p className="mt-1 text-sm text-muted">
              {item.step.track === "roadmap" ? copy.nav.roadmap : copy.nav.studentVerification} · {parcours.status[item.progress.status]}
            </p>
            {item.progress.comment ? <p className="mt-2 text-sm text-ink">{item.progress.comment}</p> : null}
            <dl className="mt-3 grid gap-1 text-sm">
              {Object.entries(item.progress.answers).map(([key, value]) => (
                <div key={key}>
                  <span className="font-semibold">{key}: </span>
                  <span>{value}</span>
                </div>
              ))}
            </dl>
            <ul className="mt-2 text-sm">
              {item.files.map((file) => (
                <li key={file.id}>
                  <a className="font-semibold text-primary" href={`/backend/admin/parcours/files/${file.id}?download=1`}>
                    {file.fileName}
                  </a>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex gap-2">
              <button type="button" className="rounded-[10px] border border-line px-3 py-2 text-sm font-semibold" onClick={() => void manual(item.step.id, "unlock")}>
                {parcours.unlock}
              </button>
              <button type="button" className="rounded-[10px] bg-primary px-3 py-2 text-sm font-semibold text-on-primary" onClick={() => void manual(item.step.id, "complete")}>
                {parcours.complete}
              </button>
            </div>
          </article>
        ))}
      </div>
      <section className="mt-6">
        <h2 className="text-lg font-bold text-ink">{parcours.history}</h2>
        <ol className="mt-3 grid gap-2 text-sm">
          {detail.events.map((event) => (
            <li key={event.id} className="rounded-2xl border border-line bg-surface px-4 py-3">
              <p className="font-semibold text-ink">
                {event.action} · {event.actorRole}
              </p>
              <p className="text-muted">{new Date(event.createdAt).toLocaleString()}</p>
              {event.comment ? <p className="mt-1 text-ink">{event.comment}</p> : null}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
