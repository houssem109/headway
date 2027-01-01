"use client";

import { Check, ChevronDown, FileSearch, Home, Landmark, Lock, LogOut, Mail, Map, Menu, Settings, ShieldCheck, Star, UserRound, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import LanguageSwitcher from "@/components/language/LanguageSwitcher";
import { useLanguage } from "@/components/language/LanguageProvider";
import Logo from "@/components/layout/Logo";
import ThemeToggle from "@/components/theme/ThemeToggle";
import { useDashboardSession } from "@/components/dashboard/useDashboardSession";
import { RoadmapStepMark, roadmapMarkState } from "@/components/dashboard/student/RoadmapStepMark";
import { StepBadgeIcon } from "@/components/dashboard/student/StudentJourney";
import { api } from "@/lib/api";
import { pickText } from "@/lib/forms";
import type { ParcoursList } from "@/lib/parcours";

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
  const [pathOpen, setPathOpen] = useState(true);
  const [roadmapOpen, setRoadmapOpen] = useState(true);
  const [parcours, setParcours] = useState<ParcoursList | null>(null);
  const copy = dictionary.dashboard;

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

  useEffect(() => {
    if (!user?.profileComplete) return;
    api<ParcoursList>("/student/parcours")
      .then((result) => {
        setParcours(result);
        if (pathname === "/student/universities" && (!result.showRoadmap || !result.showUniversity)) {
          router.replace("/student");
        }
        if (pathname === "/student/anabin" && (!result.showRoadmap || !result.showAnabin)) {
          router.replace("/student");
        }
        if ((result.roadmapSteps || []).some((step) => pathname === `/student/parcours/${step.slug}` || pathname === `/student/parcours/${step.id}`) && !result.showRoadmap) {
          router.replace("/student/roadmap");
        }
      })
      .catch(() => setParcours(null));
  }, [pathname, router, user?.profileComplete]);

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
    { href: "/student/contact", label: copy.nav.contact, icon: Mail },
    { href: "/student/reviews", label: copy.nav.reviews, icon: Star },
  ];
  const pathLinks = [
    ...(parcours?.showRoadmap && parcours.showUniversity
      ? [{ href: "/student/universities", label: copy.nav.chooseUniversity, icon: Landmark }]
      : []),
    ...(parcours?.showRoadmap && parcours.showAnabin ? [{ href: "/student/anabin", label: copy.nav.anabin, icon: FileSearch }] : []),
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
        <div className="mt-4 border-t border-white/15 pt-4">
          {parcours?.profileStep ? (
            <Link
              href={`/student/parcours/${parcours.profileStep.slug || parcours.profileStep.id}`}
              onClick={() => setMenuOpen(false)}
              className={`mb-2 flex items-center gap-3 rounded-[10px] px-3 py-3 text-sm font-semibold ${
                pathname === `/student/parcours/${parcours.profileStep.slug}` ||
                pathname === `/student/parcours/${parcours.profileStep.id}`
                  ? "bg-[#315845] text-white shadow-[inset_3px_0_#d6e99b]"
                  : "text-[#c7d9cd] hover:bg-[#315845] hover:text-white"
              }`}
            >
              {parcours.profileStep.status === "completed" ? (
                <Check className="h-4 w-4 shrink-0" />
              ) : (
                <UserRound className="h-4 w-4 shrink-0" />
              )}
              <span className="truncate">{pickText(parcours.profileStep.title, locale)}</span>
            </Link>
          ) : null}
          <div className="rounded-[12px] bg-[#143528]/70 p-1.5">
            <button
              type="button"
              aria-expanded={pathOpen}
              onClick={() => setPathOpen((current) => !current)}
              className={`flex w-full items-center justify-between gap-3 rounded-[10px] px-3 py-3 text-sm font-semibold transition-colors ${
                pathOpen ? "bg-[#214a38] text-white" : "text-[#d7e6dc] hover:bg-[#214a38] hover:text-white"
              }`}
            >
              <span className="flex min-w-0 items-center gap-3">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span className="truncate">{copy.pathTitle}</span>
              </span>
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/10">
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform ${pathOpen ? "rotate-0" : "-rotate-90 rtl:rotate-90"}`}
                />
              </span>
            </button>
            {pathOpen ? (
              <div className="mt-1.5 flex flex-col gap-1 px-1 pb-1">
                {(parcours?.steps || []).map((step) => {
                  const href = `/student/parcours/${step.slug || step.id}`;
                  const locked = step.status === "locked";
                  const active = pathname === href || pathname === `/student/parcours/${step.id}`;
                  const label = pickText(step.title, locale);
                  const rowClass = `flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-sm font-semibold ${
                    active
                      ? "bg-[#315845] text-white shadow-[inset_3px_0_#d6e99b]"
                      : locked
                        ? "cursor-not-allowed text-[#8eaa99]"
                        : "text-[#c7d9cd] hover:bg-[#315845] hover:text-white"
                  }`;

                  if (locked) {
                    return (
                      <div key={step.id} className={rowClass} title={copy.parcours.lockReason}>
                        <Lock className="h-4 w-4 shrink-0" />
                        <span className="truncate">{label}</span>
                      </div>
                    );
                  }

                  return (
                    <Link key={step.id} href={href} onClick={() => setMenuOpen(false)} className={rowClass}>
                      {step.status === "completed" ? (
                        <Check className="h-4 w-4 shrink-0" />
                      ) : (
                        <StepBadgeIcon index={step.index} className="h-4 w-4 shrink-0" />
                      )}
                      <span className="truncate">{label}</span>
                    </Link>
                  );
                })}
              </div>
            ) : null}
          </div>
          {parcours ? (
            <div className="mt-2 rounded-[12px] bg-[#143528]/70 p-1.5">
              <button
                type="button"
                aria-expanded={roadmapOpen}
                onClick={() => setRoadmapOpen((current) => !current)}
                className={`flex w-full items-center justify-between gap-3 rounded-[10px] px-3 py-3 text-sm font-semibold transition-colors ${
                  roadmapOpen ? "bg-[#214a38] text-white" : "text-[#d7e6dc] hover:bg-[#214a38] hover:text-white"
                }`}
              >
                <span className="flex min-w-0 items-center gap-3">
                  <Map className="h-4 w-4 shrink-0" />
                  <span className="truncate">{copy.nav.roadmap}</span>
                </span>
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/10">
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${roadmapOpen ? "rotate-0" : "-rotate-90 rtl:rotate-90"}`}
                  />
                </span>
              </button>
              {roadmapOpen ? (
                <div className="mt-1.5 flex flex-col px-1 pb-1">
                  {(parcours.roadmapSteps || []).map((step, index, steps) => {
                    const href = `/student/parcours/${step.slug || step.id}`;
                    const locked = step.status === "locked" || !parcours.showRoadmap;
                    const currentOpen = steps.find((item) => item.status !== "completed" && item.status !== "locked" && parcours.showRoadmap);
                    const isCurrent = Boolean(currentOpen && currentOpen.id === step.id);
                    const active = pathname === href || pathname === `/student/parcours/${step.id}`;
                    const last = index === steps.length - 1 && pathLinks.length === 0;
                    const label = pickText(step.title, locale);
                    const rowClass = `flex min-w-0 flex-1 items-center gap-3 rounded-[10px] px-2 py-2.5 text-sm font-semibold ${
                      isCurrent
                        ? "bg-[#fff6e8] text-[#9a5b00]"
                        : active
                          ? "bg-[#315845] text-white shadow-[inset_3px_0_#d6e99b]"
                          : locked
                            ? "cursor-not-allowed text-[#8eaa99]"
                            : "text-[#c7d9cd] hover:bg-[#315845] hover:text-white"
                    }`;
                    const rail = (
                      <span className="relative flex w-8 shrink-0 items-start justify-center py-2.5">
                        {!last ? (
                          <span
                            className={`absolute top-9 -bottom-3 w-0.5 ${
                              step.status === "completed" ? "bg-[#22a35a]" : "bg-[#8eaa99]"
                            }`}
                          />
                        ) : null}
                        <span className="relative z-10">
                          <RoadmapStepMark
                            state={roadmapMarkState(step.status, isCurrent, locked)}
                            tone="dark"
                          />
                        </span>
                      </span>
                    );

                    if (locked) {
                      return (
                        <div key={step.id} className="flex items-stretch" title={copy.parcours.roadmapLocked}>
                          {rail}
                          <div className={rowClass}>
                            <span className="min-w-0 flex-1 truncate">{label}</span>
                            <Lock className="h-3.5 w-3.5 shrink-0" />
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div key={step.id} className="flex items-stretch">
                        {rail}
                        <Link href={href} onClick={() => setMenuOpen(false)} className={rowClass}>
                          <span className="min-w-0 flex-1 truncate">{label}</span>
                        </Link>
                      </div>
                    );
                  })}
                  {pathLinks.map((link) => {
                    const Icon = link.icon;
                    const active = pathname === link.href;
                    return (
                      <Link
                        key={link.href}
                        href={link.href}
                        onClick={() => setMenuOpen(false)}
                        className={`flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-sm font-semibold ${
                          active
                            ? "bg-[#315845] text-white shadow-[inset_3px_0_#d6e99b]"
                            : "text-[#c7d9cd] hover:bg-[#315845] hover:text-white"
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{link.label}</span>
                      </Link>
                    );
                  })}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </>
  );

  const activeStep = [...(parcours?.profileStep ? [parcours.profileStep] : []), ...(parcours?.steps || []), ...(parcours?.roadmapSteps || [])].find(
    (step) => pathname === `/student/parcours/${step.slug}` || pathname === `/student/parcours/${step.id}`,
  );
  const currentLabel =
    pathname === "/student/settings"
      ? copy.nav.settings
      : pathname === "/student/contact"
        ? copy.nav.contact
        : pathname === "/student/reviews"
          ? copy.nav.reviews
        : pathname === "/student/universities"
        ? copy.nav.chooseUniversity
        : pathname === "/student/anabin"
          ? copy.nav.anabin
          : pathname === "/student/onboarding"
            ? copy.profileForm.profileTitle
            : activeStep
              ? pickText(activeStep.title, locale)
              : pathname.startsWith("/student/roadmap")
                ? copy.nav.roadmap
              : pathname.startsWith("/student/parcours")
                ? copy.pathTitle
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
    <div className="bg-page lg:flex lg:h-dvh lg:overflow-hidden">
      <aside className="hidden bg-[#173c2d] text-white lg:flex lg:h-dvh lg:w-[255px] lg:shrink-0 lg:flex-col lg:overflow-hidden">
        <div className="px-5 pt-7">
          <Logo light />
          <p className="mt-10 px-3 text-[0.68rem] font-semibold tracking-[0.18em] text-[#a0b7a9] uppercase">
            {copy.studentSpace}
          </p>
        </div>
        <nav className="sidebar-scroll mt-4 flex flex-1 flex-col gap-1 overflow-y-auto px-4">{nav}</nav>
        <div className="border-t border-white/10 px-4 py-4">{logoutButton}</div>
      </aside>

      <div className="page-scroll min-w-0 flex-1 lg:h-dvh lg:overflow-y-auto">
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
          <div className="sidebar-scroll max-h-[70dvh] overflow-y-auto border-b border-line bg-[#173c2d] px-4 py-4 text-white lg:hidden">
            <nav className="flex flex-col gap-1">{nav}</nav>
            <div className="mt-3">{logoutButton}</div>
          </div>
        ) : null}

        <main className="px-4 py-6 md:px-8 md:py-7">{children}</main>
      </div>
    </div>
  );
}
