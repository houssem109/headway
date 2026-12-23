"use client";

import Link from "next/link";
import { useLanguage } from "@/components/language/LanguageProvider";

interface LogoProps {
  light?: boolean;
}

export default function Logo({ light = false }: LogoProps) {
  const { dictionary } = useLanguage();

  return (
    <Link
      href="/"
      aria-label={dictionary.brand.ariaLabel}
      className="flex items-center gap-2.5"
    >
      <svg
        aria-hidden
        viewBox="0 0 40 40"
        className="h-10 w-10 shrink-0 md:h-11 md:w-11"
      >
        <rect width="40" height="40" rx="13" fill="#14684e" />
        <path
          d="M11 9V31M28 17V31M11 23L28 12"
          fill="none"
          stroke="white"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <path d="M20 8H32V20Z" fill="#aae3ba" />
      </svg>

      <span
        dir="ltr"
        className={`text-[1.35rem] leading-none font-bold tracking-[-0.03em] md:text-[1.55rem] ${
          light ? "text-white" : "text-ink"
        }`}
      >
        Headaway
      </span>
    </Link>
  );
}
