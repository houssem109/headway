"use client";

import { Check, Lock, Mail, Phone } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useLanguage } from "@/components/language/LanguageProvider";
import { RoadmapStepMark, roadmapMarkState } from "@/components/dashboard/student/RoadmapStepMark";
import { PassportArt } from "@/components/dashboard/student/StudentJourney";
import { api, ApiError } from "@/lib/api";
import { pickText } from "@/lib/forms";
import type { ParcoursList, StepStatus } from "@/lib/parcours";

function statusLabel(status: StepStatus, copy: Record<string, string>) {
  return copy[status] || status;
}

export default function StudentParcoursHome({
  compact = false,
  track = "verification",
}: {
  compact?: boolean;
  track?: "verification" | "roadmap";
}) {
  const { locale, dictionary } = useLanguage();
  const copy = dictionary.dashboard;
  const parcours = copy.parcours;
  const [data, setData] = useState<ParcoursList | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<ParcoursList>("/student/parcours")
      .then(setData)
      .catch((caught) => {
        const code = caught instanceof ApiError ? caught.code : "REQUEST_FAILED";
        setError(copy.errors[code as keyof typeof copy.errors] || copy.errors.REQUEST_FAILED);
      });
  }, [copy]);

  if (error) {
    return <p className="rounded-2xl bg-surface-muted px-4 py-3 text-sm text-ink">{error}</p>;
  }
  if (!data) {
    return <p className="text-sm text-muted">{copy.loading}</p>;
  }

  const listed =
    track === "roadmap"
      ? data.roadmapSteps || []
      : [...(data.profileStep ? [data.profileStep] : []), ...(data.steps || [])];
  const completed = listed.filter((step) => step.status === "completed").length;
  const total = listed.length;
  const current =
    listed.find((step) => step.id === data.currentStepId) ??
    listed.find((step) => step.status !== "completed") ??
    listed[0];
  const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
  const ready = total > 0 && completed === total;
  const currentNumber = current?.index ?? 0;
  const lockedReason = track === "roadmap" && !data.showRoadmap ? parcours.roadmapLocked : parcours.lockReason;

  return (
    <div className="mx-auto max-w-[1500px]">
      {compact ? null : (
        <>
          <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[11px] font-bold tracking-[0.16em] text-muted uppercase">{copy.studentEyebrow}</p>
              <h1 className="mt-1.5 text-[2rem] leading-tight font-bold tracking-[-0.04em] text-ink">{copy.studentTitle}</h1>
              <p className="mt-1.5 max-w-xl text-[13px] leading-6 text-muted">{copy.studentSubtitle}</p>
            </div>
            <span className="inline-flex items-center gap-2 self-start rounded-full bg-chip px-3 py-1.5 text-[11px] font-semibold text-ink sm:self-auto">
              <span className="h-1.5 w-1.5 rounded-full bg-highlight" />
              {ready ? copy.ready : copy.inPreparation}
            </span>
          </div>

          <section className="mb-6 flex flex-col gap-5 overflow-hidden rounded-[17px] bg-surface-muted px-5 py-6 md:flex-row md:items-center md:px-6">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold tracking-[0.16em] text-muted uppercase">{copy.journeyLabel}</p>
              <h2 className="mt-1.5 max-w-lg text-[23px] font-bold tracking-[-0.03em] text-ink">{copy.journeyTitle}</h2>
              <p className="mt-1.5 max-w-lg text-[13px] leading-6 text-muted">{parcours.journeyText}</p>
            </div>
            <PassportArt className="hidden h-[100px] w-[110px] shrink-0 opacity-90 lg:block" />
            <div className="min-w-[190px] rounded-2xl bg-surface/80 px-4 py-3 shadow-[0_8px_20px_rgba(23,63,50,0.08)]">
              <p className="text-xs font-bold tracking-[0.04em] text-primary">{copy.applicationProgress}</p>
              <p className="mt-1 text-[32px] leading-none font-bold tracking-[-0.04em] text-primary">{percent}%</p>
              <div className="progress-track mt-3 h-2.5 overflow-hidden rounded-full">
                <div className="progress-fill h-full rounded-full transition-[width] duration-300" style={{ width: `${percent}%` }} />
              </div>
              <p className="mt-2 text-xs font-semibold text-ink">
                {copy.ofSteps.replace("{completed}", String(completed)).replace("{total}", String(total))}
              </p>
            </div>
          </section>
        </>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          <section className="rounded-[20px] border border-line bg-surface p-5">
            <h2 className="text-lg font-bold text-ink">{parcours.instructionsTitle}</h2>
            <ol className="mt-3 grid gap-2 text-sm leading-6 text-ink">
              <li>1. {parcours.instructionOne}</li>
              <li>2. {parcours.instructionTwo}</li>
              <li>3. {parcours.instructionThree}</li>
              <li>4. {parcours.instructionFour}</li>
            </ol>
            {current && !ready ? (
              <p className="mt-4 text-sm font-semibold text-ink">
                {parcours.nowDo
                  .replace("{current}", String(currentNumber))
                  .replace("{total}", String(total))
                  .replace("{title}", pickText(current.title, locale))}
              </p>
            ) : null}
          </section>

        <aside className="rounded-[20px] border border-line bg-surface p-5 lg:col-start-2 lg:row-span-3 lg:row-start-1">
          <p className="text-sm font-semibold leading-6 text-ink">{parcours.contactHelp}</p>
          <Link
            href="/student/contact"
            className="mt-4 inline-flex min-h-10 items-center rounded-[10px] bg-primary px-4 text-sm font-semibold text-on-primary"
          >
            {parcours.contactPage}
          </Link>
          <a href={`mailto:${data.contactEmail || "houssembenjaafar98@gmail.com"}`} className="mt-4 flex items-start gap-2 text-sm font-semibold text-primary hover:underline">
            <Mail className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="break-all">{data.contactEmail || "houssembenjaafar98@gmail.com"}</span>
          </a>
          <a href={`tel:${data.contactPhone || "95398928"}`} className="mt-3 flex items-center gap-2 text-sm font-semibold text-primary hover:underline">
            <Phone className="h-4 w-4 shrink-0" />
            <span>{data.contactPhone || "95398928"}</span>
          </a>
        </aside>

        <div>
          {current ? (
            <section className="rounded-[20px] border border-line bg-surface p-5">
              <p className="text-xs font-semibold tracking-[0.14em] text-muted uppercase">{parcours.currentStatus}</p>
              <h2 className="mt-2 text-xl font-bold text-ink">{pickText(current.title, locale)}</h2>
              <p className="mt-2 text-sm text-ink">{statusLabel(current.status, parcours.status)}</p>
              {current.status === "changes_requested" && current.comment ? (
                <p className="mt-3 rounded-2xl bg-surface-muted px-4 py-3 text-sm text-ink">{current.comment}</p>
              ) : null}
              {current.status === "blocked" ? (
                <div className="mt-3 text-sm text-ink">
                  <p>{pickText(current.result.message, locale)}</p>
                  {current.result.linkUrl ? (
                    <a className="mt-2 inline-block font-semibold text-primary" href={current.result.linkUrl} target="_blank" rel="noreferrer">
                      {pickText(current.result.linkLabel, locale) || current.result.linkUrl}
                    </a>
                  ) : null}
                </div>
              ) : null}
              {current.status !== "locked" ? (
                <Link
                  href={`/student/parcours/${current.slug || current.id}`}
                  className="mt-4 inline-flex min-h-10 items-center rounded-[10px] bg-primary px-4 text-sm font-semibold text-on-primary"
                >
                  {current.status === "completed" || current.status === "submitted" || current.status === "blocked"
                    ? parcours.reviewStep
                    : parcours.openStep}
                </Link>
              ) : null}
            </section>
          ) : (
            <p className="mt-4 text-sm text-muted">{track === "roadmap" && !data.showRoadmap ? parcours.roadmapLocked : parcours.noSteps}</p>
          )}

          {track === "verification" && compact === false ? (
            <Link
              href="/student/roadmap"
              className="mt-4 inline-flex min-h-10 items-center rounded-[10px] border border-line px-4 text-sm font-semibold text-ink"
            >
              {copy.nav.roadmap}
            </Link>
          ) : null}

          {track === "roadmap" ? (
            <section className="mt-4 rounded-[24px] bg-white px-4 py-4 shadow-[0_8px_24px_rgba(23,63,50,0.06)]">
              <div className="mb-4 flex items-center justify-between rounded-[16px] bg-[#f6eeeb] px-4 py-3 text-[#1b3c45]">
                <span className="text-lg font-bold">{parcours.roadmapCardTitle}</span>
              </div>
              <ol>
                {listed.map((step, index) => {
                  const locked = step.status === "locked" || !data.showRoadmap;
                  const currentOpen = listed.find((item) => item.status !== "completed" && item.status !== "locked");
                  const isCurrent = Boolean(currentOpen && currentOpen.id === step.id && !locked);
                  const last = index === listed.length - 1;
                  const titleClass = isCurrent
                    ? "font-bold text-[#c56a00]"
                    : step.status === "completed"
                      ? "font-semibold text-[#1b3c45]"
                      : locked
                        ? "font-medium text-[#9aa8a0]"
                        : "font-semibold text-ink";
                  const rowClass = `flex min-w-0 flex-1 items-center gap-3 rounded-[16px] px-3 py-3 ${
                    isCurrent ? "bg-[#fff4e5]" : ""
                  }`;
                  const body = locked ? (
                    <div className={`${rowClass} opacity-90`} aria-disabled="true">
                      <span className={`min-w-0 flex-1 ${titleClass}`}>{pickText(step.title, locale)}</span>
                      <Lock className="h-4 w-4 shrink-0 text-[#c5d0c9]" />
                    </div>
                  ) : (
                    <Link href={`/student/parcours/${step.slug || step.id}`} className={`${rowClass} hover:bg-chip`}>
                      <span className={`min-w-0 flex-1 ${titleClass}`}>{pickText(step.title, locale)}</span>
                    </Link>
                  );

                  return (
                    <li key={step.id} className="flex items-stretch gap-3">
                      <span className="relative flex w-7 shrink-0 items-start justify-center">
                        {!last ? (
                          <span
                            className={`absolute top-8 -bottom-1 w-0.5 ${
                              step.status === "completed" ? "bg-[#22a35a]" : "bg-[#d5dee0]"
                            }`}
                          />
                        ) : null}
                        <span className="relative z-10 mt-3">
                          <RoadmapStepMark state={roadmapMarkState(step.status, isCurrent, locked)} />
                        </span>
                      </span>
                      {body}
                    </li>
                  );
                })}
              </ol>
            </section>
          ) : (
            <ol className="mt-4 grid gap-3">
              {listed.map((step) => {
                const locked = step.status === "locked";
                const content = (
                  <>
                    <span
                      className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-semibold ${
                        step.status === "completed"
                          ? "bg-[#f6eeeb] text-[#1b3c45]"
                          : locked
                            ? "bg-surface-muted text-muted"
                            : "bg-primary text-on-primary"
                      }`}
                    >
                      {step.status === "completed" ? <Check className="h-4 w-4" /> : locked ? <Lock className="h-4 w-4" /> : step.index}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-ink">{pickText(step.title, locale)}</span>
                      <span className="mt-1 block text-xs text-muted">
                        {locked ? lockedReason : statusLabel(step.status, parcours.status)}
                      </span>
                    </span>
                  </>
                );

                return (
                  <li key={step.id}>
                    {locked ? (
                      <div className="flex items-center gap-3 rounded-[20px] border border-line bg-surface px-4 py-4 opacity-80" aria-disabled="true">
                        {content}
                      </div>
                    ) : (
                      <Link
                        href={`/student/parcours/${step.slug || step.id}`}
                        className="flex items-center gap-3 rounded-[20px] border border-line bg-surface px-4 py-4 hover:bg-chip"
                      >
                        {content}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </div>
    </div>
  );
}
