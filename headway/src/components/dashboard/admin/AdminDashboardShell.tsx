"use client";

import { ClipboardCheck, ClipboardList, FileSearch, Landmark, LayoutDashboard, LogOut, Menu, Settings, ShieldCheck, Star, UserRound, Users, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import LanguageSwitcher from "@/components/language/LanguageSwitcher";
import { useLanguage } from "@/components/language/LanguageProvider";
import Logo from "@/components/layout/Logo";
import ThemeToggle from "@/components/theme/ThemeToggle";
import { useDashboardSession } from "@/components/dashboard/useDashboardSession";

export default function AdminDashboardShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const { dictionary } = useLanguage();
  const pathname = usePathname();
  const { user, errorCode, logout } = useDashboardSession("admin");
  const [menuOpen, setMenuOpen] = useState(false);
  const copy = dictionary.dashboard;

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
    { href: "/admin", label: copy.nav.overview, icon: LayoutDashboard },
    { href: "/admin/students", label: copy.nav.students, icon: Users },
    { href: "/admin/verification", label: copy.nav.verification, icon: ClipboardCheck },
    { href: "/admin/student-verification", label: copy.nav.studentVerification, icon: ShieldCheck },
    { href: "/admin/universities", label: copy.nav.universities, icon: Landmark },
    { href: "/admin/forms", label: copy.nav.steps, icon: ClipboardList },
    { href: "/admin/reviews", label: copy.nav.reviews, icon: Star },
    { href: "/admin/profile-form", label: copy.nav.profileForm, icon: UserRound },
    { href: "/admin/anabin", label: copy.nav.anabinSync, icon: FileSearch },
    { href: "/admin/settings", label: copy.nav.settings, icon: Settings },
  ];

  const nav = links.map((link) => {
    const Icon = link.icon;
    const active =
      pathname === link.href || (link.href === "/admin/universities" && pathname.startsWith(`${link.href}/`));

    return (
      <Link
        key={link.href}
        href={link.href}
        onClick={() => setMenuOpen(false)}
        className={`flex items-center gap-3 rounded-2xl px-3 py-3 text-sm font-semibold ${
          active ? "bg-[#d8ee91] text-[#173b2d]" : "text-white/85 hover:bg-white/10"
        }`}
      >
        <Icon className="h-4 w-4" />
        {link.label}
      </Link>
    );
  });

  const currentLabel =
    pathname.startsWith("/admin/universities")
      ? copy.nav.universities
      : pathname.startsWith("/admin/students")
      ? copy.nav.students
      : pathname === "/admin/verification"
        ? copy.nav.verification
      : pathname === "/admin/student-verification"
        ? copy.nav.studentVerification
      : pathname === "/admin/forms"
        ? copy.nav.steps
        : pathname === "/admin/reviews"
          ? copy.nav.reviews
        : pathname === "/admin/profile-form"
          ? copy.nav.profileForm
          : pathname === "/admin/anabin"
            ? copy.nav.anabinSync
            : pathname === "/admin/settings"
              ? copy.nav.settings
              : copy.nav.overview;

  const logoutButton = (
    <button
      type="button"
      onClick={logout}
      className="flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-sm font-semibold text-white/85 hover:bg-white/10"
    >
      <LogOut className="h-4 w-4" />
      {copy.logout}
    </button>
  );

  return (
    <div className="bg-page lg:flex lg:h-dvh lg:overflow-hidden">
      <aside className="hidden bg-[#173028] text-white lg:flex lg:h-dvh lg:w-[260px] lg:shrink-0 lg:flex-col lg:overflow-hidden">
        <div className="px-4 pt-5">
          <Logo light />
          <p className="mt-8 px-3 text-[0.68rem] font-semibold tracking-[0.18em] text-white/60 uppercase">
            {copy.adminSpace}
          </p>
        </div>
        <nav className="mt-4 flex flex-1 flex-col gap-1 overflow-y-auto px-4">{nav}</nav>
        <div className="border-t border-white/10 px-4 py-4">{logoutButton}</div>
      </aside>

      <div className="min-w-0 flex-1 lg:h-dvh lg:overflow-y-auto">
        <header className="sticky top-0 z-40 border-b border-line bg-header/90 backdrop-blur-md">
          <div className="flex items-center justify-between gap-3 px-4 py-3 md:px-6">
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
            <p className="hidden text-sm text-muted lg:block">
              {copy.adminSpace}
              <span className="mx-2">/</span>
              <span className="font-semibold text-ink">{currentLabel}</span>
            </p>
            <div className="flex items-center gap-2">
              <LanguageSwitcher />
              <ThemeToggle />
            </div>
          </div>
        </header>

        {menuOpen ? (
          <div className="max-h-[70dvh] overflow-y-auto border-b border-line bg-[#173028] px-4 py-4 text-white lg:hidden">
            <nav className="flex flex-col gap-1">{nav}</nav>
            <div className="mt-3">{logoutButton}</div>
          </div>
        ) : null}

        <main className="px-4 py-6 md:px-6 md:py-8">{children}</main>
      </div>
    </div>
  );
}
