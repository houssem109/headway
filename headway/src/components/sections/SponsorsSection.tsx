"use client";

import { useLanguage } from "@/components/language/LanguageProvider";

const SponsorsSection = () => {
  const { dictionary } = useLanguage();
  const { partners } = dictionary;
  const loopItems = [...partners.items, ...partners.items];

  return (
    <section id="partners" className="overflow-hidden bg-surface py-16 md:py-20">
      <div className="mx-auto max-w-7xl px-4 text-center md:px-6">
        <span className="text-sm font-bold uppercase tracking-widest text-highlight">
          {partners.eyebrow}
        </span>

        <h2 className="mt-4 text-3xl font-bold text-ink">{partners.title}</h2>

        <p className="mx-auto mt-4 max-w-xl leading-7 text-muted">
          {partners.description}
        </p>
      </div>

      <div className="partners-marquee mt-10 md:mt-12">
        <div className="partners-track">
          {loopItems.map((sponsor, index) => (
            <div
              key={`${sponsor.id}-${index}`}
              className="flex h-24 min-w-[180px] items-center justify-center rounded-2xl border border-line bg-page px-6 sm:min-w-[220px] md:h-28 md:min-w-[240px]"
            >
              <span className="font-bold text-ink">{sponsor.name}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default SponsorsSection;
