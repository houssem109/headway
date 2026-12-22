
import Link from "next/link";

const HeroSection = () => {
  return (
    <section className="bg-[#F5F6F0] px-6 py-24 md:py-32">
      <div className="mx-auto grid max-w-7xl items-center gap-16 md:grid-cols-2">
        <div>
          <span className="mb-6 inline-block rounded-full bg-[#DFEAD8] px-4 py-2 text-sm font-semibold text-[#173F32]">
            Your journey to Germany starts here
          </span>

          <h1 className="text-5xl font-bold leading-tight tracking-tight md:text-7xl">
            Your future.
            <br />
            Your education.
            <br />
            <span className="text-[#8BAA55]">Our guidance.</span>
          </h1>

          <p className="mt-7 max-w-lg text-lg leading-8 text-gray-600">
            Prepare for your academic journey in Germany with personalized
            guidance, organized documentation, and clear steps.
          </p>

          <div className="mt-9 flex flex-wrap gap-4">
            <Link
              href="/register"
              className="rounded-full bg-[#173F32] px-7 py-4 font-semibold text-white transition hover:bg-[#285C49]"
            >
              Start Your Journey
            </Link>

            <a
              href="#about"
              className="rounded-full border border-[#173F32] px-7 py-4 font-semibold text-[#173F32] transition hover:bg-[#DFEAD8]"
            >
              Discover Headaway
            </a>
          </div>

          <p className="mt-8 text-sm text-gray-500">
            Personalized support for your student visa preparation.
          </p>
        </div>

        <div className="relative">
          <div className="flex min-h-[400px] items-center justify-center rounded-[2rem] bg-[#DFEAD8] p-8">
            <div className="max-w-sm rounded-3xl bg-white p-8 shadow-xl">
              <span className="text-sm font-semibold text-[#8BAA55]">
                YOUR NEXT CHAPTER
              </span>

              <h2 className="mt-4 text-3xl font-bold text-[#173F32]">
                Germany is waiting for you.
              </h2>

              <p className="mt-4 leading-7 text-gray-500">
                One organized journey. Clear steps. Better preparation.
              </p>

              <div className="mt-8 h-2 overflow-hidden rounded-full bg-gray-100">
                <div className="h-full w-2/3 rounded-full bg-[#A6C66B]" />
              </div>

              <p className="mt-3 text-xs text-gray-400">
                Your journey, step by step.
              </p>
            </div>
          </div>

          <div className="absolute -right-3 -top-5 rounded-2xl bg-[#D8EE91] px-5 py-4 font-bold text-[#173F32] shadow-lg">
            Study in Germany
          </div>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
