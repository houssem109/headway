
import { sponsors } from "@/data/home";

const SponsorsSection = () => {
  return (
    <section id="partners" className="bg-white px-6 py-20">
      <div className="mx-auto max-w-7xl text-center">
        <span className="text-sm font-bold uppercase tracking-widest text-[#8BAA55]">
          Our Network
        </span>

        <h2 className="mt-4 text-3xl font-bold">
          Our Partners & Sponsors
        </h2>

        <p className="mx-auto mt-4 max-w-xl leading-7 text-gray-500">
          Building connections that help students access useful
          educational opportunities and support.
        </p>

        <div className="mt-12 grid grid-cols-2 gap-5 md:grid-cols-4">
          {sponsors.map((sponsor) => (
            <div
              key={sponsor.id}
              className="flex min-h-28 items-center justify-center rounded-2xl border border-gray-200 bg-[#F5F6F0] p-6"
            >
              <span className="font-bold text-[#173F32]">
                {sponsor.name}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default SponsorsSection;
