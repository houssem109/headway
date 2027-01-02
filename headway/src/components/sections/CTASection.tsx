"use client";

import Link from "next/link";
import { useLanguage } from "@/components/language/LanguageProvider";

const CTASection = () => {
  const { dictionary } = useLanguage();
  const { cta } = dictionary;

  return (
    <section className="bg-page px-4 py-16 md:px-6 md:py-20">
      <div className="mx-auto max-w-7xl rounded-[2rem] bg-[#1b3c45] px-5 py-12 text-center text-white sm:px-8 md:px-20 md:py-16">
        <h2 className="mx-auto max-w-3xl text-3xl font-bold md:text-5xl">
          {cta.title}
        </h2>

        <p className="mx-auto mt-6 max-w-xl leading-7 text-[#c5d4d8]">
          {cta.description}
        </p>

        <Link
          href="/register"
          className="mt-9 inline-block rounded-full bg-[#de8b77] px-8 py-4 font-semibold text-[#1b3c45] transition hover:bg-[#e9a294]"
        >
          {cta.button}
        </Link>
      </div>
    </section>
  );
};

export default CTASection;
