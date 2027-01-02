"use client";

import Link from "next/link";
import { useLanguage } from "@/components/language/LanguageProvider";

const HeroSection = () => {
  const { dictionary } = useLanguage();
  const { hero } = dictionary;

  return (
    <section className="relative overflow-hidden bg-[#1b3c45] px-4 py-16 text-white md:px-6 md:py-28">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 h-72 w-72 rounded-full bg-[#de8b77]/20 blur-3xl ltr:-right-16 rtl:-left-16"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-28 h-80 w-80 rounded-full bg-white/5 blur-3xl ltr:-left-20 rtl:-right-20"
      />

      <div className="relative mx-auto grid max-w-7xl items-center gap-12 md:grid-cols-2 md:gap-16">
        <div>
          <span className="mb-6 inline-block rounded-full bg-white/10 px-4 py-2 text-sm font-semibold text-[#f3d2cb]">
            {hero.badge}
          </span>

          <h1 className="text-4xl font-bold leading-tight tracking-tight sm:text-5xl md:text-7xl">
            {hero.titleLine1}
            <br />
            {hero.titleLine2}
            <br />
            <span className="text-[#de8b77]">{hero.titleHighlight}</span>
          </h1>

          <p className="mt-7 max-w-lg text-lg leading-8 text-[#c5d4d8]">
            {hero.description}
          </p>

          <div className="mt-9 flex flex-wrap gap-4">
            <Link
              href="/register"
              className="rounded-full bg-[#de8b77] px-7 py-4 font-semibold text-[#1b3c45] transition hover:bg-[#e9a294]"
            >
              {hero.primaryCta}
            </Link>

            <a
              href="#about"
              className="rounded-full border border-white/30 px-7 py-4 font-semibold text-white transition hover:bg-white/10"
            >
              {hero.secondaryCta}
            </a>
          </div>

          <p className="mt-8 text-sm text-[#c5d4d8]">{hero.note}</p>
        </div>

        <div className="relative">
          <div className="flex min-h-[280px] items-center justify-center rounded-[2rem] bg-[#16343c] p-5 sm:min-h-[400px] sm:p-8">
            <div className="relative w-full max-w-sm">
              <img
                src="/logo.png"
                alt=""
                className="mx-auto mb-6 h-28 w-28 rounded-[28px] object-cover shadow-lg sm:h-32 sm:w-32"
              />

              <div className="rounded-3xl bg-white p-6 text-[#1b3c45] shadow-xl sm:p-8">
                <span className="text-sm font-semibold text-[#c46f5c]">
                  {hero.cardEyebrow}
                </span>

                <h2 className="mt-4 text-3xl font-bold">{hero.cardTitle}</h2>

                <p className="mt-4 leading-7 text-[#5d7076]">
                  {hero.cardDescription}
                </p>

                <div className="mt-8 h-2 overflow-hidden rounded-full bg-[#f6eeeb]">
                  <div className="h-full w-2/3 rounded-full bg-[#de8b77]" />
                </div>

                <p className="mt-3 text-xs text-[#5d7076]">{hero.cardProgress}</p>
              </div>
            </div>
          </div>

          <div className="absolute -top-4 rounded-2xl bg-[#de8b77] px-4 py-3 text-sm font-bold text-[#1b3c45] shadow-lg sm:-top-5 sm:px-5 sm:py-4 sm:text-base ltr:-right-2 rtl:-left-2 sm:ltr:-right-3 sm:rtl:-left-3">
            {hero.floatingBadge}
          </div>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
