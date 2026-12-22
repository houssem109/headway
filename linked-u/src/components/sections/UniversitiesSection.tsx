
import { universities } from "@/data/home";

const UniversitiesSection = () => {
  return (
    <section id="universities" className="px-6 py-24">
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div>
            <span className="text-sm font-bold uppercase tracking-widest text-[#8BAA55]">
              Explore Opportunities
            </span>

            <h2 className="mt-4 text-4xl font-bold">
              Universities in Germany
            </h2>
          </div>

          <p className="max-w-md leading-7 text-gray-600">
            Discover educational institutions and explore potential
            academic opportunities.
          </p>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {universities.map((university) => (
            <article
              key={university.id}
              className="rounded-3xl border border-gray-200 bg-white p-7 shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
            >
              <div className="mb-7 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#DFEAD8] text-2xl">
                🎓
              </div>

              <h3 className="text-xl font-bold text-[#173F32]">
                {university.name}
              </h3>

              <p className="mt-3 text-sm text-gray-500">
                {university.location}
              </p>

              <span className="mt-6 inline-block rounded-full bg-[#F0F4E9] px-4 py-2 text-xs font-semibold text-[#173F32]">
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
