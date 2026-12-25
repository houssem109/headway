"use client";

import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  FileText,
  GraduationCap,
  Landmark,
  UserRound,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { useLanguage } from "@/components/language/LanguageProvider";
import { pickText, type StudentStepSummary } from "@/lib/forms";

type StudentStepsContextValue = {
  steps: StudentStepSummary[];
  loaded: boolean;
  refreshSteps: () => void;
};

const StudentStepsContext = createContext<StudentStepsContextValue | null>(null);

export function StudentStepsProvider({
  steps,
  loaded,
  refreshSteps,
  children,
}: StudentStepsContextValue & { children: React.ReactNode }) {
  return (
    <StudentStepsContext.Provider value={{ steps, loaded, refreshSteps }}>
      {children}
    </StudentStepsContext.Provider>
  );
}

export function useStudentSteps() {
  return useContext(StudentStepsContext);
}

export function progressFromSteps(steps: StudentStepSummary[]) {
  const total = steps.length;
  const completed = steps.filter((step) => step.complete).length;
  const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
  return { completed, total, percent };
}

export function StepBadgeIcon({
  index,
  className,
}: {
  index: number;
  className?: string;
}) {
  switch ((Math.max(index, 1) - 1) % 6) {
    case 0:
      return <UserRound className={className} />;
    case 1:
      return <BookOpen className={className} />;
    case 2:
      return <GraduationCap className={className} />;
    case 3:
      return <Landmark className={className} />;
    case 4:
      return <Wallet className={className} />;
    default:
      return <FileText className={className} />;
  }
}

export function PassportArt({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 120 110"
      fill="none"
      className={className}
    >
      <rect
        fill="#a9c4a0"
        height="86"
        rx="9"
        stroke="#618e6b"
        transform="rotate(12 34 8)"
        width="64"
        x="34"
        y="8"
      />
      <rect
        fill="#305c43"
        height="82"
        rx="9"
        transform="rotate(-9 14 17)"
        width="65"
        x="14"
        y="17"
      />
      <g stroke="#d6e99b" transform="rotate(-9 14 17)">
        <circle cx="47" cy="52" r="15" />
        <ellipse cx="47" cy="52" rx="7" ry="15" />
        <path d="M32 52h30M38 42h18M38 62h18M34 77h26" strokeWidth="1.5" />
      </g>
      <path
        d="M92 16l4-10m3 16 12-3M12 7 5 3"
        stroke="#719c72"
        strokeLinecap="round"
        strokeWidth="2"
      />
    </svg>
  );
}

export function ApplicationTracker({
  steps,
  activeId,
}: {
  steps: StudentStepSummary[];
  activeId?: string;
}) {
  const { locale, dictionary } = useLanguage();
  const copy = dictionary.dashboard;

  return (
    <aside className="rounded-2xl border border-line bg-surface p-5 shadow-[0_4px_15px_rgba(35,58,44,0.04)]">
      <h2 className="text-[15px] font-bold text-ink">{copy.followTitle}</h2>
      <p className="mt-1 text-xs text-muted">{copy.followText}</p>
      <ol className="mt-4">
        {steps.map((step) => {
          const title = pickText(step.title, locale);
          const href = `/student/forms/${step.id}`;
          const active = activeId === step.id;
          const status = step.complete ? copy.completed : copy.toComplete;
          const row = (
            <>
              <span
                className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border text-[11px] ${
                  step.complete
                    ? "border-[#dcebd6] bg-[#dcebd6] text-[#2d6845]"
                    : active
                      ? "border-primary bg-primary text-on-primary"
                      : "border-line text-muted"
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

          return (
            <li key={step.id} className="border-b border-line/70 last:border-0">
              <Link
                href={href}
                className={`flex items-center gap-3 py-3 ${active ? "opacity-100" : "hover:opacity-80"}`}
              >
                {row}
              </Link>
            </li>
          );
        })}
      </ol>
    </aside>
  );
}

export function StepStrip({
  steps,
  activeId,
}: {
  steps: StudentStepSummary[];
  activeId?: string;
}) {
  const { locale, dictionary } = useLanguage();
  const copy = dictionary.dashboard;
  const stripRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  function updateScrollState() {
    const node = stripRef.current;
    if (!node) return;
    const max = Math.max(0, node.scrollWidth - node.clientWidth);
    const left = Math.abs(node.scrollLeft);
    setCanScrollLeft(left > 2);
    setCanScrollRight(left < max - 2);
  }

  function scrollStrip(direction: -1 | 1) {
    const node = stripRef.current;
    if (!node) return;
    const amount = Math.max(180, Math.round(node.clientWidth * 0.65));
    const rtl = document.documentElement.dir === "rtl";
    node.scrollBy({
      left: (rtl ? -direction : direction) * amount,
      behavior: "smooth",
    });
  }

  useEffect(() => {
    const node = stripRef.current;
    if (!node) return;

    updateScrollState();
    const active = node.querySelector<HTMLElement>('[aria-current="step"]');
    active?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });

    node.addEventListener("scroll", updateScrollState, { passive: true });
    window.addEventListener("resize", updateScrollState);
    return () => {
      node.removeEventListener("scroll", updateScrollState);
      window.removeEventListener("resize", updateScrollState);
    };
  }, [activeId, steps.length, locale]);

  if (steps.length === 0) return null;

  return (
    <div className="mb-6 flex items-center gap-2 border-b border-line pb-5">
      <button
        type="button"
        aria-label={copy.scrollStepsLeft}
        disabled={!canScrollLeft}
        onClick={() => scrollStrip(-1)}
        className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-line bg-surface text-primary shadow-[0_2px_8px_rgba(23,63,50,0.08)] disabled:cursor-default disabled:opacity-35"
      >
        <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
      </button>
      <div
        ref={stripRef}
        className="flex min-w-0 flex-1 items-center gap-4 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
      >
        {steps.map((step) => {
          const title = pickText(step.title, locale);
          const href = `/student/forms/${step.id}`;
          const current = activeId === step.id;
          const content = (
            <>
              <span
                className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border text-[11px] ${
                  current
                    ? "border-primary bg-primary text-on-primary"
                    : step.complete
                      ? "border-[#dcebd6] bg-[#dcebd6] text-[#2d6845]"
                      : "border-line text-muted"
                }`}
              >
                {step.complete && !current ? <Check className="h-3.5 w-3.5" /> : step.index}
              </span>
              <span className="hidden whitespace-nowrap sm:inline">{title}</span>
            </>
          );

          const className = `flex shrink-0 items-center gap-1.5 px-1 py-1 text-[11px] ${
            current ? "font-bold text-primary" : "text-muted hover:text-primary"
          }`;

          return (
            <Link
              key={step.id}
              href={href}
              className={className}
              aria-current={current ? "step" : undefined}
              aria-label={copy.forms.openStep.replace("{title}", title)}
            >
              {content}
            </Link>
          );
        })}
      </div>
      <button
        type="button"
        aria-label={copy.scrollStepsRight}
        disabled={!canScrollRight}
        onClick={() => scrollStrip(1)}
        className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-line bg-surface text-primary shadow-[0_2px_8px_rgba(23,63,50,0.08)] disabled:cursor-default disabled:opacity-35"
      >
        <ChevronRight className="h-4 w-4 rtl:rotate-180" />
      </button>
    </div>
  );
}

export default function StudentJourney({
  steps,
  activeId,
  children,
}: {
  steps: StudentStepSummary[];
  activeId?: string;
  children: React.ReactNode;
}) {
  const { dictionary } = useLanguage();
  const copy = dictionary.dashboard;
  const { completed, total, percent } = progressFromSteps(steps);
  const ready = total > 0 && completed === total;

  return (
    <div className="mx-auto max-w-[1500px]">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold tracking-[0.16em] text-muted uppercase">
            {copy.studentEyebrow}
          </p>
          <h1 className="mt-1.5 text-[2rem] leading-tight font-bold tracking-[-0.04em] text-ink">
            {copy.studentTitle}
          </h1>
          <p className="mt-1.5 max-w-xl text-[13px] leading-6 text-muted">{copy.studentSubtitle}</p>
        </div>
        <span className="inline-flex items-center gap-2 self-start rounded-full bg-chip px-3 py-1.5 text-[11px] font-semibold text-ink sm:self-auto">
          <span className="h-1.5 w-1.5 rounded-full bg-highlight" />
          {ready ? copy.ready : copy.inPreparation}
        </span>
      </div>

      <section className="mb-6 flex flex-col gap-5 overflow-hidden rounded-[17px] bg-surface-muted px-5 py-6 md:flex-row md:items-center md:px-6">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold tracking-[0.16em] text-muted uppercase">
            {copy.journeyLabel}
          </p>
          <h2 className="mt-1.5 max-w-lg text-[23px] font-bold tracking-[-0.03em] text-ink">
            {copy.journeyTitle}
          </h2>
          <p className="mt-1.5 max-w-lg text-[13px] leading-6 text-muted">
            {copy.journeyText}
          </p>
        </div>
        <PassportArt className="hidden h-[100px] w-[110px] shrink-0 opacity-90 lg:block" />
        <div className="min-w-[190px] rounded-2xl bg-surface/80 px-4 py-3 shadow-[0_8px_20px_rgba(23,63,50,0.08)]">
          <p className="text-xs font-bold tracking-[0.04em] text-primary">{copy.applicationProgress}</p>
          <p className="mt-1 text-[32px] leading-none font-bold tracking-[-0.04em] text-primary">
            {percent}%
          </p>
          <div className="progress-track mt-3 h-2.5 overflow-hidden rounded-full">
            <div
              className="progress-fill h-full rounded-full transition-[width] duration-300"
              style={{ width: `${percent}%` }}
            />
          </div>
          <p className="mt-2 text-xs font-semibold text-ink">
            {copy.ofSections
              .replace("{completed}", String(completed))
              .replace("{total}", String(total))}
          </p>
        </div>
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_286px]">
        <div className="min-w-0">{children}</div>
        <ApplicationTracker steps={steps} activeId={activeId} />
      </div>
    </div>
  );
}
