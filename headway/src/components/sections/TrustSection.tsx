"use client";

import { useLanguage } from "@/components/language/LanguageProvider";

const TrustSection = () => {
  const { dictionary } = useLanguage();

  return (
    <section className="border-y border-line bg-surface px-4 py-8 md:px-6">
      <div className="mx-auto flex max-w-7xl flex-wrap justify-center gap-x-12 gap-y-5">
        {dictionary.trust.items.map((item) => (
          <div key={item} className="flex items-center gap-3">
            <span className="h-2 w-2 rounded-full bg-progress" />
            <span className="text-sm font-semibold text-ink">{item}</span>
          </div>
        ))}
      </div>
    </section>
  );
};

export default TrustSection;
