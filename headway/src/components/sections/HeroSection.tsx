"use client";

import Link from "next/link";
import { useLanguage } from "@/components/language/LanguageProvider";

const HeroSection = () => {
  const { dictionary } = useLanguage();
  const { hero } = dictionary;

  return (
    <section className="bg-page px-4 py-16 md:px-6 md:py-32">
      <div className="mx-auto grid max-w-7xl items-center gap-12 md:grid-cols-2 md:gap-16">
        <div>
          <span className="mb-6 inline-block rounded-full bg-surface-muted px-4 py-2 text-sm font-semibold text-ink">
            {hero.badge}
          </span>

          <h1 className="text-4xl font-bold leading-tight tracking-tight text-ink sm:text-5xl md:text-7xl">
            {hero.titleLine1}
            <br />
            {hero.titleLine2}
            <br />
            <span className="text-highlight">{hero.titleHighlight}</span>
          </h1>

          <p className="mt-7 max-w-lg text-lg leading-8 text-muted">
            {hero.description}
          </p>

          <div className="mt-9 flex flex-wrap gap-4">
            <Link
              href="/register"
              className="rounded-full bg-primary px-7 py-4 font-semibold text-on-primary transition hover:bg-primary-hover"
            >
              {hero.primaryCta}
            </Link>

            <a
              href="#about"
              className="rounded-full border border-primary px-7 py-4 font-semibold text-ink transition hover:bg-surface-muted"
            >
              {hero.secondaryCta}
            </a>
          </div>

          <p className="mt-8 text-sm text-muted">{hero.note}</p>
        </div>

        <div className="relative">
          <div className="flex min-h-[280px] items-center justify-center rounded-[2rem] bg-surface-muted p-5 sm:min-h-[400px] sm:p-8">
            <div className="max-w-sm rounded-3xl bg-surface p-6 shadow-xl sm:p-8">
              <span className="text-sm font-semibold text-highlight">
                {hero.cardEyebrow}
              </span>

              <h2 className="mt-4 text-3xl font-bold text-ink">
                {hero.cardTitle}
              </h2>

              <p className="mt-4 leading-7 text-muted">{hero.cardDescription}</p>

              <div className="mt-8 h-2 overflow-hidden rounded-full bg-chip">
                <div className="h-full w-2/3 rounded-full bg-progress" />
              </div>

              <p className="mt-3 text-xs text-muted">{hero.cardProgress}</p>
            </div>
          </div>

          <div className="absolute -top-4 rounded-2xl bg-accent px-4 py-3 text-sm font-bold text-[#173F32] shadow-lg sm:-top-5 sm:px-5 sm:py-4 sm:text-base ltr:-right-2 rtl:-left-2 sm:ltr:-right-3 sm:rtl:-left-3">
            {hero.floatingBadge}
          </div>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
