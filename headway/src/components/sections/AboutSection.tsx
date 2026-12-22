"use client";

import { useLanguage } from "@/components/language/LanguageProvider";

const AboutSection = () => {
  const { dictionary } = useLanguage();
  const { about } = dictionary;

  return (
    <section id="about" className="bg-page px-4 py-16 md:px-6 md:py-24">
      <div className="mx-auto grid max-w-7xl gap-12 md:grid-cols-2">
        <div>
          <span className="text-sm font-bold uppercase tracking-widest text-highlight">
            {about.eyebrow}
          </span>

          <h2 className="mt-5 text-3xl font-bold leading-tight text-ink md:text-5xl">
            {about.title}
          </h2>
        </div>

        <div>
          <p className="text-lg leading-8 text-muted">{about.paragraph1}</p>

          <p className="mt-5 leading-8 text-muted">{about.paragraph2}</p>
        </div>
      </div>
    </section>
  );
};

export default AboutSection;
