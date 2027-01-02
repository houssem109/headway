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
      <img
        src="/logo.png"
        alt=""
        width={44}
        height={44}
        className="h-10 w-10 shrink-0 rounded-[12px] object-cover md:h-11 md:w-11"
      />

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
