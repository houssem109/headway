"use client";

import { useLanguage } from "@/components/language/LanguageProvider";

const UniversitiesSection = () => {
  const { dictionary } = useLanguage();
  const { universities } = dictionary;

  return (
    <section id="universities" className="bg-page px-4 py-16 md:px-6 md:py-24">
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div>
            <span className="text-sm font-bold uppercase tracking-widest text-highlight">
              {universities.eyebrow}
            </span>

            <h2 className="mt-4 text-3xl font-bold text-ink md:text-4xl">
              {universities.title}
            </h2>
          </div>

          <p className="max-w-md leading-7 text-muted">
            {universities.description}
          </p>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {universities.items.map((university) => (
            <article
              key={university.id}
              className="rounded-3xl border border-line bg-surface p-7 shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
            >
              <div className="mb-7 flex h-16 w-16 items-center justify-center rounded-2xl bg-surface-muted text-2xl">
                🎓
              </div>

              <h3 className="text-xl font-bold text-ink">{university.name}</h3>

              <p className="mt-3 text-sm text-muted">{university.location}</p>

              <span className="mt-6 inline-block rounded-full bg-chip px-4 py-2 text-xs font-semibold text-ink">
                {university.category}
              </span>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};

export default UniversitiesSection;
