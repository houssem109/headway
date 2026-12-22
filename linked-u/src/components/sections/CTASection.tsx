
import Link from "next/link";

const CTASection = () => {
  return (
    <section className="px-6 py-20">
      <div className="mx-auto max-w-7xl rounded-[2rem] bg-[#D8EE91] px-8 py-16 text-center md:px-20">
        <h2 className="mx-auto max-w-3xl text-4xl font-bold text-[#173F32] md:text-5xl">
          Ready to take the next step?
        </h2>

        <p className="mx-auto mt-6 max-w-xl leading-7 text-[#49634A]">
          Start organizing your preparation and move closer to your
          academic goals in Germany.
        </p>

        <Link
          href="/register"
          className="mt-9 inline-block rounded-full bg-[#173F32] px-8 py-4 font-semibold text-white transition hover:bg-[#285C49]"
        >
          Get Started Today
        </Link>
      </div>
    </section>
  );
};

export default CTASection;
