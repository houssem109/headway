"use client";

import { Home, LogOut, Menu, Settings, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { pickText, type StudentStepSummary } from "@/lib/forms";
import LanguageSwitcher from "@/components/language/LanguageSwitcher";
import { useLanguage } from "@/components/language/LanguageProvider";
import Logo from "@/components/layout/Logo";
import ThemeToggle from "@/components/theme/ThemeToggle";
import { useDashboardSession } from "@/components/dashboard/useDashboardSession";
import {
  StepBadgeIcon,
  StudentStepsProvider,
} from "@/components/dashboard/student/StudentJourney";

export default function StudentDashboardShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const { locale, dictionary } = useLanguage();
  const pathname = usePathname();
  const router = useRouter();
  const { user, errorCode, logout } = useDashboardSession("student");
  const [menuOpen, setMenuOpen] = useState(false);
  const [steps, setSteps] = useState<StudentStepSummary[]>([]);
  const [stepsLoaded, setStepsLoaded] = useState(false);
  const copy = dictionary.dashboard;

  const refreshSteps = useCallback(() => {
    if (!user?.profileComplete) return;
    api<{ steps: StudentStepSummary[] }>("/student/forms")
      .then((result) => setSteps(result.steps))
      .catch(() => setSteps([]))
      .finally(() => setStepsLoaded(true));
  }, [user?.profileComplete]);

  useEffect(() => {
    refreshSteps();
  }, [pathname, refreshSteps]);

  useEffect(() => {
    if (!user) return;
    if (!user.profileComplete && pathname !== "/student/onboarding") {
      router.replace("/student/onboarding");
      return;
    }
    if (user.profileComplete && pathname === "/student/onboarding") {
      router.replace("/student");
    }
  }, [pathname, router, user]);

  if (errorCode) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-page px-4 text-center text-sm text-ink">
        {copy.errors[errorCode as keyof typeof copy.errors] || copy.errors.REQUEST_FAILED}
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-page text-sm text-muted">
        {copy.loading}
      </div>
    );
  }

  const links = [
    { href: "/student", label: copy.nav.home, icon: Home },
    { href: "/student/settings", label: copy.nav.settings, icon: Settings },
  ];

  const nav = (
    <>
      {links.map((link) => {
        const Icon = link.icon;
        const active = pathname === link.href;

        return (
          <Link
            key={link.href}
            href={link.href}
            onClick={() => setMenuOpen(false)}
            className={`flex items-center gap-3 rounded-[10px] px-3 py-3 text-sm font-semibold ${
              active
                ? "bg-[#315845] text-white shadow-[inset_3px_0_#d6e99b]"
                : "text-[#c7d9cd] hover:bg-[#315845] hover:text-white"
            }`}
          >
            <Icon className="h-4 w-4" />
            {link.label}
          </Link>
        );
      })}
      {user.profileComplete ? (
        <div className="mt-4">
          <p className="px-3 text-[0.68rem] font-semibold tracking-[0.18em] text-[#a0b7a9] uppercase">
            {copy.pathTitle}
          </p>
          <div className="mt-2 flex flex-col gap-1">
            {steps.map((step) => {
              const href = `/student/forms/${step.id}`;
              const active = pathname === href;
              const label = pickText(step.title, locale);

              if (!step.unlocked) {
                return (
                  <span
                    key={step.id}
                    className="flex items-center gap-3 rounded-[10px] px-3 py-3 text-sm font-semibold text-white/40"
                  >
                    <StepBadgeIcon index={step.index} className="h-4 w-4" />
                    {label}
                  </span>
                );
              }

              return (
                <Link
                  key={step.id}
                  href={href}
                  onClick={() => setMenuOpen(false)}
                  className={`flex items-center gap-3 rounded-[10px] px-3 py-3 text-sm font-semibold ${
                    active
                      ? "bg-[#315845] text-white shadow-[inset_3px_0_#d6e99b]"
                      : "text-[#c7d9cd] hover:bg-[#315845] hover:text-white"
                  }`}
                >
                  <StepBadgeIcon index={step.index} className="h-4 w-4" />
                  {label}
                </Link>
              );
            })}
          </div>
        </div>
      ) : null}
    </>
  );

  const activeStep = steps.find((step) => pathname === `/student/forms/${step.id}`);
  const currentLabel =
    pathname === "/student/settings"
      ? copy.nav.settings
      : pathname === "/student/onboarding"
        ? copy.profileForm.profileTitle
        : activeStep
          ? pickText(activeStep.title, locale)
          : copy.nav.home;

  const logoutButton = (
    <button
      type="button"
      onClick={logout}
      className="flex w-full items-center gap-3 rounded-[10px] px-3 py-3 text-sm font-semibold text-[#c7d9cd] hover:bg-[#315845] hover:text-white"
    >
      <LogOut className="h-4 w-4" />
      {copy.logout}
    </button>
  );

  return (
    <StudentStepsProvider steps={steps} loaded={stepsLoaded} refreshSteps={refreshSteps}>
      <div className="bg-page lg:flex lg:h-dvh lg:overflow-hidden">
        <aside className="hidden bg-[#173c2d] text-white lg:flex lg:h-dvh lg:w-[255px] lg:shrink-0 lg:flex-col lg:overflow-hidden">
          <div className="px-5 pt-7">
            <Logo light />
            <p className="mt-10 px-3 text-[0.68rem] font-semibold tracking-[0.18em] text-[#a0b7a9] uppercase">
              {copy.studentSpace}
            </p>
          </div>
          <nav className="mt-4 flex flex-1 flex-col gap-1 overflow-y-auto px-4">{nav}</nav>
          <div className="border-t border-white/10 px-4 py-4">{logoutButton}</div>
        </aside>

        <div className="min-w-0 flex-1 lg:h-dvh lg:overflow-y-auto">
          <header className="sticky top-0 z-40 border-b border-line bg-header">
            <div className="flex items-center justify-between gap-3 px-4 py-3 md:px-8">
              <div className="flex items-center gap-3 lg:hidden">
                <button
                  type="button"
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink"
                  aria-label={menuOpen ? dictionary.nav.close : dictionary.nav.menu}
                  onClick={() => setMenuOpen((current) => !current)}
                >
                  {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                </button>
                <Logo />
              </div>
              <p className="hidden text-[13px] text-muted lg:block">
                {copy.studentSpace}
                <span className="mx-2">/</span>
                <span className="font-semibold text-ink">{currentLabel}</span>
              </p>
              <div className="flex items-center gap-2 md:gap-3">
                <div className="hidden items-center gap-2 text-xs text-muted md:flex">
                  <span className="inline-flex h-[15px] w-[23px] overflow-hidden rounded-[3px] shadow-[0_0_0_1px_rgba(0,0,0,0.08)]">
                    <span className="grid h-full w-full place-items-center bg-[#e92738]">
                      <span className="h-2 w-2 rounded-full bg-white" />
                    </span>
                  </span>
                  <span>{copy.tunisia}</span>
                  <span>→</span>
                  <span className="inline-flex h-[15px] w-[23px] overflow-hidden rounded-[3px] shadow-[0_0_0_1px_rgba(0,0,0,0.08)]">
                    <span className="flex h-full w-full flex-col">
                      <span className="h-1/3 bg-[#252525]" />
                      <span className="h-1/3 bg-[#d83835]" />
                      <span className="h-1/3 bg-[#f3c44d]" />
                    </span>
                  </span>
                  <span>{copy.germany}</span>
                </div>
                <LanguageSwitcher />
                <ThemeToggle />
              </div>
            </div>
          </header>

          {menuOpen ? (
            <div className="max-h-[70dvh] overflow-y-auto border-b border-line bg-[#173c2d] px-4 py-4 text-white lg:hidden">
              <nav className="flex flex-col gap-1">{nav}</nav>
              <div className="mt-3">{logoutButton}</div>
            </div>
          ) : null}

          <main className="px-4 py-6 md:px-8 md:py-7">{children}</main>
        </div>
      </div>
    </StudentStepsProvider>
  );
}
