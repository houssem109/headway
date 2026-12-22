"use client";

import { useLanguage } from "@/components/language/LanguageProvider";

const ServicesSection = () => {
  const { dictionary } = useLanguage();
  const { services } = dictionary;

  return (
    <section id="services" className="bg-band px-4 py-16 text-band-text md:px-6 md:py-24">
      <div className="mx-auto max-w-7xl">
        <div className="max-w-2xl">
          <span className="text-sm font-bold uppercase tracking-widest text-accent">
            {services.eyebrow}
          </span>

          <h2 className="mt-5 text-3xl font-bold md:text-5xl">{services.title}</h2>

          <p className="mt-5 leading-7 text-band-muted">{services.description}</p>
        </div>

        <div className="mt-16 grid gap-6 md:grid-cols-3">
          {services.items.map((service) => (
            <article
              key={service.id}
              className="rounded-3xl border border-white/15 bg-white/5 p-8 transition hover:-translate-y-2 hover:bg-white/10"
            >
              <span className="text-sm font-bold text-accent">
                {service.number}
              </span>

              <h3 className="mt-8 text-2xl font-bold">{service.title}</h3>

              <p className="mt-5 leading-7 text-band-muted">
                {service.description}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};

export default ServicesSection;
