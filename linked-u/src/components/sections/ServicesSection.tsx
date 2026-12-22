
import { services } from "@/data/home";

const ServicesSection = () => {
  return (
    <section id="services" className="bg-[#173F32] px-6 py-24 text-white">
      <div className="mx-auto max-w-7xl">
        <div className="max-w-2xl">
          <span className="text-sm font-bold uppercase tracking-widest text-[#D8EE91]">
            What We Offer
          </span>

          <h2 className="mt-5 text-4xl font-bold md:text-5xl">
            Everything you need to prepare.
          </h2>

          <p className="mt-5 leading-7 text-gray-300">
            A structured approach to help you understand and organize
            your preparation.
          </p>
        </div>

        <div className="mt-16 grid gap-6 md:grid-cols-3">
          {services.map((service) => (
            <article
              key={service.id}
              className="rounded-3xl border border-white/15 bg-white/5 p-8 transition hover:-translate-y-2 hover:bg-white/10"
            >
              <span className="text-sm font-bold text-[#D8EE91]">
                {service.number}
              </span>

              <h3 className="mt-8 text-2xl font-bold">
                {service.title}
              </h3>

              <p className="mt-5 leading-7 text-gray-300">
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
