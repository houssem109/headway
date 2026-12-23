"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/components/language/LanguageProvider";
import { api, ApiError } from "@/lib/api";

type AdminStudent = {
  id: string;
  email: string;
  fullName: string;
  status: string;
  progress: number;
};

type AdminOverview = {
  stats: {
    students: number;
    admins: number;
    inProgress: number;
    ready: number;
  };
  students: AdminStudent[];
};

export default function AdminDashboard({
  view = "overview",
}: {
  view?: "overview" | "students";
}) {
  const { dictionary } = useLanguage();
  const copy = dictionary.dashboard;
  const [data, setData] = useState<AdminOverview | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<AdminOverview>("/admin/overview")
      .then(setData)
      .catch((caught) => {
        const code = caught instanceof ApiError ? caught.code : "REQUEST_FAILED";
        setError(copy.errors[code as keyof typeof copy.errors] || copy.errors.REQUEST_FAILED);
      });
  }, [copy.errors]);

  const cards = [
    [copy.stats.students, data?.stats.students ?? 0],
    [copy.stats.inProgress, data?.stats.inProgress ?? 0],
    [copy.stats.ready, data?.stats.ready ?? 0],
    [copy.stats.admins, data?.stats.admins ?? 0],
  ] as const;

  return (
    <div className="mx-auto max-w-6xl">
      <p className="text-xs font-semibold tracking-[0.18em] text-highlight uppercase">
        {copy.adminEyebrow}
      </p>
      <h1 className="mt-3 text-3xl font-bold text-ink md:text-4xl">
        {view === "students" ? copy.studentList : copy.adminTitle}
      </h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">{copy.adminSubtitle}</p>

      {error ? (
        <p className="mt-6 rounded-2xl bg-surface-muted px-4 py-3 text-sm text-ink">{error}</p>
      ) : null}

      {view === "overview" ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map(([label, value]) => (
            <article key={label} className="rounded-[24px] border border-line bg-surface p-5">
              <p className="text-sm text-muted">{label}</p>
              <p className="mt-3 text-3xl font-bold text-ink">{value}</p>
            </article>
          ))}
        </div>
      ) : null}

      <section className="mt-6 overflow-hidden rounded-[28px] border border-line bg-surface">
        <div className="border-b border-line px-5 py-4">
          <h2 className="text-lg font-bold text-ink">{copy.studentList}</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-start text-sm">
            <thead className="bg-surface-muted text-ink">
              <tr>
                <th className="px-5 py-3 font-semibold">{copy.table.name}</th>
                <th className="px-5 py-3 font-semibold">{copy.table.email}</th>
                <th className="px-5 py-3 font-semibold">{copy.table.progress}</th>
                <th className="px-5 py-3 font-semibold">{copy.table.status}</th>
              </tr>
            </thead>
            <tbody>
              {(data?.students || []).map((student) => (
                <tr key={student.id} className="border-t border-line">
                  <td className="px-5 py-4 text-ink">{student.fullName || copy.unnamed}</td>
                  <td className="px-5 py-4 text-muted">{student.email}</td>
                  <td className="px-5 py-4 text-ink">{student.progress}%</td>
                  <td className="px-5 py-4 text-muted">
                    {student.progress === 100 ? copy.ready : copy.inPreparation}
                  </td>
                </tr>
              ))}
              {data && data.students.length === 0 ? (
                <tr>
                  <td className="px-5 py-6 text-muted" colSpan={4}>
                    {copy.noStudents}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
