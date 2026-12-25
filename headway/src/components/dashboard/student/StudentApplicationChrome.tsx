"use client";

import {
  BookOpen,
  Check,
  ClipboardList,
  FileText,
  GraduationCap,
  IdCard,
  Landmark,
  UserRound,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { useLanguage } from "@/components/language/LanguageProvider";
import { pickText, type StudentStepSummary } from "@/lib/forms";
import { fillCopy, studentProgress } from "@/components/dashboard/student/studentProgress";

const STEP_ICONS = [UserRound, IdCard, GraduationCap, Landmark, Wallet, FileText, BookOpen, ClipboardList];

export function StepGlyph({ index, className }: { index: number; className?: string }) {
  const Icon = STEP_ICONS[(Math.max(index, 1) - 1) % STEP_ICONS.length];
  return <Icon className={className} />;
}

export function StudentApplicationIntro({ ready }: { ready: boolean }) {
  const { dictionary } = useLanguage();
  const copy = dictionary.dashboard;

  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="text-[11px] font-bold tracking-[0.18em] text-highlight uppercase">
          {copy.studentEyebrow}
        </p>
        <h1 className="mt-1.5 text-[2rem] leading-tight font-bold tracking-[-0.04em] text-ink">
          {copy.studentTitle}
        </h1>
        <p className="mt-1.5 max-w-xl text-[13px] leading-6 text-muted">{copy.studentSubtitle}</p>
      </div>
      <span className="inline-flex w-fit items-center gap-2 rounded-full bg-chip px-3 py-1.5 text-[11px] font-semibold text-ink">
        <span className="h-[7px] w-[7px] rounded-full bg-highlight" />
        {ready ? copy.applicationReady : copy.applicationStatus}
      </span>
    </div>
  );
}

function PassportArt() {
  return (
    <svg
      className="hidden h-[100px] w-[110px] shrink-0 opacity-90 lg:block"
      fill="none"
      viewBox="0 0 120 110"
      aria-hidden
    >
      <rect fill="#a9c4a0" height="86" rx="9" stroke="#618e6b" transform="rotate(12 34 8)" width="64" x="34" y="8" />
      <rect fill="#305c43" height="82" rx="9" transform="rotate(-9 14 17)" width="65" x="14" y="17" />
      <g stroke="#d6e99b" transform="rotate(-9 14 17)">
        <circle cx="47" cy="52" r="15" />
        <ellipse cx="47" cy="52" rx="7" ry="15" />
        <path d="M32 52h30M38 42h18M38 62h18M34 77h26" strokeWidth="1.5" />
      </g>
      <path d="M92 16l4-10m3 16 12-3M12 7 5 3" stroke="#719c72" strokeLinecap="round" strokeWidth="2" />
    </svg>
  );
}

export function StudentJourneyHero({ steps }: { steps: StudentStepSummary[] }) {
  const { dictionary } = useLanguage();
  const copy = dictionary.dashboard;
  const { total, completed, percent } = studentProgress(steps);

  return (
    <section className="mb-6 flex flex-col gap-5 overflow-hidden rounded-[17px] bg-surface-muted px-5 py-6 md:flex-row md:items-center md:px-6">
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-bold tracking-[0.18em] text-highlight uppercase">
          {copy.journeyLabel}
        </p>
        <h2 className="mt-1.5 max-w-lg text-[23px] leading-tight font-bold tracking-[-0.03em] text-ink">
          {copy.journeyTitle}
        </h2>
        <p className="mt-1.5 max-w-lg text-[13px] leading-6 text-muted">{copy.journeyText}</p>
      </div>
      <PassportArt />
      <div className="min-w-[170px]">
        <p className="text-[13px] text-muted">{copy.applicationProgress}</p>
        <p className="mt-1 text-[32px] leading-none font-bold tracking-[-0.04em] text-ink">{percent}%</p>
        <div className="mt-2 h-[7px] overflow-hidden rounded-full bg-line">
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-300"
            style={{ width: `${percent}%` }}
          />
        </div>
        <p className="mt-2 text-[13px] text-muted">
          {fillCopy(copy.ofSections, { completed, total })}
        </p>
      </div>
    </section>
  );
}

export function StudentStepStrip({
  steps,
  activeId,
}: {
  steps: StudentStepSummary[];
  activeId?: string;
}) {
  const { locale } = useLanguage();

  if (steps.length === 0) return null;

  return (
    <div className="mb-6 flex items-center gap-1 overflow-x-auto border-b border-line pb-5">
      {steps.map((step) => {
        const current = step.id === activeId;
        const label = pickText(step.title, locale);
        const content = (
          <>
            <span
              className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] ${
                current
                  ? "bg-primary text-on-primary"
                  : step.complete
                    ? "bg-surface-muted text-primary"
                    : "border border-line text-muted"
              }`}
            >
              {step.complete && !current ? <Check className="h-3.5 w-3.5" /> : step.index}
            </span>
            <span className="hidden max-w-[8.5rem] truncate lg:inline">{label}</span>
          </>
        );

        const className = `flex shrink-0 items-center gap-1.5 rounded-lg px-1 py-1 text-[11px] ${
          current ? "font-bold text-primary" : "text-muted"
        }`;

        if (!step.unlocked) {
          return (
            <span key={step.id} className={`${className} opacity-50`} title={label}>
              {content}
            </span>
          );
        }

        return (
          <Link
            key={step.id}
            href={`/student/forms/${step.id}`}
            className={`${className} hover:text-ink`}
            title={label}
            aria-current={current ? "step" : undefined}
          >
            {content}
          </Link>
        );
      })}
    </div>
  );
}

export function StudentApplicationTracker({
  steps,
  activeId,
}: {
  steps: StudentStepSummary[];
  activeId?: string;
}) {
  const { locale, dictionary } = useLanguage();
  const copy = dictionary.dashboard;

  return (
    <aside className="rounded-2xl border border-line bg-surface p-5 shadow-[0_4px_15px_#233a2c04]">
      <h3 className="text-[15px] font-bold text-ink">{copy.followTitle}</h3>
      <p className="mt-1 text-[13px] text-muted">{copy.followText}</p>
      <div className="mt-4">
        {steps.map((step) => {
          const current = step.id === activeId;
          const title = pickText(step.title, locale);
          const status = step.complete ? copy.completed : step.unlocked ? copy.toComplete : copy.locked;
          const row = (
            <>
              <span
                className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] ${
                  step.complete
                    ? "bg-surface-muted text-primary"
                    : current
                      ? "border border-primary text-primary"
                      : "border border-line text-muted"
                }`}
              >
                {step.complete ? <Check className="h-3.5 w-3.5" /> : step.index}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-xs font-bold text-ink">{title}</span>
                <span className="block text-[11px] text-muted">{status}</span>
              </span>
            </>
          );

          const className = `flex items-center gap-3 border-b border-line py-3 last:border-0 ${
            current ? "rounded-xl bg-chip/70 px-2" : ""
          }`;

          if (!step.unlocked) {
            return (
              <div key={step.id} className={`${className} opacity-55`}>
                {row}
              </div>
            );
          }

          return (
            <Link key={step.id} href={`/student/forms/${step.id}`} className={`${className} hover:bg-chip/50`}>
              {row}
            </Link>
          );
        })}
      </div>
    </aside>
  );
}

export function StudentApplicationWorkspace({
  steps,
  activeId,
  children,
}: {
  steps: StudentStepSummary[];
  activeId?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_286px]">
      <div className="min-w-0">{children}</div>
      <StudentApplicationTracker steps={steps} activeId={activeId} />
    </div>
  );
}
