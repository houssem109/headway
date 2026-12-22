"use client";

import Link from "next/link";
import { useLanguage } from "@/components/language/LanguageProvider";

interface LogoProps {
  light?: boolean;
}

export default function Logo({ light = false }: LogoProps) {
  const { dictionary } = useLanguage();
  const ink = light ? "text-white" : "text-ink";

  return (
    <Link
      href="/"
      aria-label={dictionary.brand.ariaLabel}
      className="flex items-center gap-3"
    >
      <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white shadow-[0_0_0_1px_rgba(18,56,44,0.12)] md:h-12 md:w-12">
        <span className="text-[1.45rem] font-semibold leading-none tracking-[-0.04em] text-[#12382C] md:text-[1.75rem]">
          h
        </span>
        <span
          aria-hidden
          className="absolute top-[8px] right-[9px] h-[6px] w-[6px] rounded-full bg-[#F26A2B] md:top-[10px] md:right-[11px] md:h-[7px] md:w-[7px]"
        />
      </span>

      <span className="hidden flex-col sm:flex" dir="ltr">
        <span
          className={`flex items-start text-[1.35rem] leading-none font-bold tracking-[-0.03em] md:text-[1.7rem] ${ink}`}
        >
          {dictionary.brand.name}
          <span
            aria-hidden
            className="mt-[3px] ml-[3px] h-[7px] w-[7px] rounded-full bg-[#F2C200]"
          />
        </span>
        <span
          className={`mt-[6px] text-[0.62rem] leading-none font-semibold tracking-[0.18em] uppercase ${
            light ? "text-white/90" : "text-ink"
          }`}
        >
          {dictionary.brand.tagline}
        </span>
      </span>
    </Link>
  );
}
