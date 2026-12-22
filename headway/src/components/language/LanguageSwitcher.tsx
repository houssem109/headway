"use client";

import { Check, ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { locales, type Locale } from "@/locales";
import { useLanguage } from "./LanguageProvider";

const localeCodes: Record<Locale, string> = {
  en: "EN",
  fr: "FR",
  ar: "AR",
};

export default function LanguageSwitcher() {
  const { locale, dictionary, setLocale } = useLanguage();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handlePointerDown(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  function chooseLocale(nextLocale: Locale) {
    setLocale(nextLocale);
    setOpen(false);
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={dictionary.language.label}
        onClick={() => setOpen((current) => !current)}
        className="flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-2 text-sm font-semibold text-ink shadow-sm transition hover:bg-surface-muted"
      >
        <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[0.7rem] tracking-wide">
          {localeCodes[locale]}
        </span>
        <span className="hidden sm:inline">{dictionary.language[locale]}</span>
        <ChevronDown
          className={`h-4 w-4 text-muted transition ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open ? (
        <div
          role="listbox"
          aria-label={dictionary.language.label}
          className="absolute end-0 z-50 mt-2 min-w-44 overflow-hidden rounded-2xl border border-line bg-surface p-1.5 shadow-xl"
        >
          {locales.map((item) => {
            const selected = item === locale;

            return (
              <button
                key={item}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => chooseLocale(item)}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-start text-sm transition ${
                  selected
                    ? "bg-surface-muted font-semibold text-ink"
                    : "text-ink hover:bg-chip"
                }`}
              >
                <span className="flex items-center gap-2">
                  <span className="w-7 text-xs font-bold text-muted">
                    {localeCodes[item]}
                  </span>
                  {dictionary.language[item]}
                </span>
                {selected ? <Check className="h-4 w-4 text-highlight" /> : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
