"use client";

import { Moon, Sun } from "lucide-react";
import { useLanguage } from "@/components/language/LanguageProvider";

const STORAGE_KEY = "headaway-theme";

export default function ThemeToggle() {
  const { dictionary } = useLanguage();

  function toggleTheme() {
    const current =
      document.documentElement.getAttribute("data-theme") === "dark"
        ? "dark"
        : "light";
    const next = current === "dark" ? "light" : "dark";

    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem(STORAGE_KEY, next);
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={dictionary.theme.toggle}
      className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface-muted text-ink shadow-sm transition hover:bg-accent hover:text-[#173b2d]"
    >
      <Moon className="theme-icon-light h-[18px] w-[18px]" strokeWidth={1.8} />
      <Sun className="theme-icon-dark h-[18px] w-[18px]" strokeWidth={1.8} />
    </button>
  );
}
