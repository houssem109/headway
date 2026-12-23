"use client";

import Link from "next/link";
import LanguageSwitcher from "@/components/language/LanguageSwitcher";
import { useLanguage } from "@/components/language/LanguageProvider";
import Logo from "@/components/layout/Logo";
import ThemeToggle from "@/components/theme/ThemeToggle";

export default function AuthShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const { dictionary } = useLanguage();

  return (
    <div className="min-h-screen bg-page">
      <header className="border-b border-line bg-header/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 md:px-6">
          <Logo />
          <div className="flex items-center gap-2">
            <LanguageSwitcher />
            <ThemeToggle />
            <Link
              href="/"
              className="hidden text-sm font-semibold text-ink hover:text-highlight sm:inline"
            >
              {dictionary.auth.backHome}
            </Link>
          </div>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-6xl justify-center px-4 py-10 md:px-6 md:py-16">
        {children}
      </main>
    </div>
  );
}
