import Link from "next/link";

interface LogoProps {
  light?: boolean;
}

export default function Logo({ light = false }: LogoProps) {
  const ink = light ? "text-white" : "text-[#12382C]";

  return (
    <Link
      href="/"
      aria-label="Headaway Study Abroad"
      className="flex items-center gap-3"
    >
      <span className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white shadow-[0_0_0_1px_rgba(18,56,44,0.12)]">
        <span className="text-[1.75rem] font-semibold leading-none tracking-[-0.04em] text-[#12382C]">
          h
        </span>
        <span
          aria-hidden
          className="absolute top-[10px] right-[11px] h-[7px] w-[7px] rounded-full bg-[#F26A2B]"
        />
      </span>

      <span className="flex flex-col">
        <span
          className={`flex items-start text-[1.7rem] leading-none font-bold tracking-[-0.03em] ${ink}`}
        >
          headaway
          <span
            aria-hidden
            className="mt-[3px] ml-[3px] h-[7px] w-[7px] rounded-full bg-[#F2C200]"
          />
        </span>
        <span
          className={`mt-[6px] text-[0.62rem] leading-none font-semibold tracking-[0.28em] uppercase ${
            light ? "text-white/90" : "text-[#12382C]"
          }`}
        >
          Study Abroad
        </span>
      </span>
    </Link>
  );
}
