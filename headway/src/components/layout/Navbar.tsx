"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import LanguageSwitcher from "@/components/language/LanguageSwitcher";
import { useLanguage } from "@/components/language/LanguageProvider";
import ThemeToggle from "@/components/theme/ThemeToggle";
import { api, dashboardPath, type AuthUser } from "@/lib/api";
import Logo from "./Logo";

const Navbar = () => {
  const { dictionary } = useLanguage();
  const [menuOpen, setMenuOpen] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    api<{ user: AuthUser }>("/auth/me")
      .then((result) => setUser(result.user))
      .catch(() => setUser(null));
  }, []);

  const links = [
    { href: "#about", label: dictionary.nav.about },
    { href: "#services", label: dictionary.nav.services },
    { href: "#universities", label: dictionary.nav.universities },
    { href: "#partners", label: dictionary.nav.partners },
  ];

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-header/90 backdrop-blur-md">
      <nav className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 md:px-6 md:py-4">
        <Logo />

        <div className="hidden items-center gap-8 lg:flex">
          {links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-sm text-ink hover:text-highlight"
            >
              {link.label}
            </a>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <LanguageSwitcher />
          <ThemeToggle />

          {user ? (
            <Link
              href={dashboardPath(user.role)}
              className="hidden whitespace-nowrap rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary transition hover:bg-primary-hover sm:inline-flex"
            >
              {dictionary.nav.dashboard}
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="hidden text-sm font-semibold text-ink lg:block"
              >
                {dictionary.nav.login}
              </Link>

              <Link
                href="/register"
                className="hidden whitespace-nowrap rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary transition hover:bg-primary-hover sm:inline-flex"
              >
                {dictionary.nav.getStarted}
              </Link>
            </>
          )}

          <button
            type="button"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink lg:hidden"
            aria-label={menuOpen ? dictionary.nav.close : dictionary.nav.menu}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((current) => !current)}
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </nav>

      {menuOpen ? (
        <div className="border-t border-line bg-header px-4 py-4 lg:hidden">
          <div className="mx-auto flex max-w-7xl flex-col gap-3">
            {links.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="rounded-xl px-3 py-3 text-sm font-semibold text-ink hover:bg-surface-muted"
                onClick={() => setMenuOpen(false)}
              >
                {link.label}
              </a>
            ))}
            {user ? (
              <Link
                href={dashboardPath(user.role)}
                className="rounded-full bg-primary px-5 py-3 text-center text-sm font-semibold text-on-primary"
                onClick={() => setMenuOpen(false)}
              >
                {dictionary.nav.dashboard}
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-xl px-3 py-3 text-sm font-semibold text-ink hover:bg-surface-muted"
                  onClick={() => setMenuOpen(false)}
                >
                  {dictionary.nav.login}
                </Link>
                <Link
                  href="/register"
                  className="rounded-full bg-primary px-5 py-3 text-center text-sm font-semibold text-on-primary"
                  onClick={() => setMenuOpen(false)}
                >
                  {dictionary.nav.getStarted}
                </Link>
              </>
            )}
          </div>
        </div>
      ) : null}
    </header>
  );
};

export default Navbar;
