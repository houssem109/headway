
import Link from "next/link";
import Logo from "./Logo";

const Navbar = () => {
  return (
    <header className="sticky top-0 z-50 border-b border-gray-200 bg-white/90 backdrop-blur-md">
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
        <Logo />

        <div className="hidden items-center gap-8 md:flex">
          <a href="#about" className="text-sm hover:text-[#8BAA55]">
            About
          </a>
          <a href="#services" className="text-sm hover:text-[#8BAA55]">
            Services
          </a>
          <a href="#universities" className="text-sm hover:text-[#8BAA55]">
            Universities
          </a>
          <a href="#partners" className="text-sm hover:text-[#8BAA55]">
            Partners
          </a>
        </div>

        <div className="flex items-center gap-4">
          <Link
            href="/login"
            className="hidden text-sm font-semibold md:block"
          >
            Login
          </Link>

          <Link
            href="/register"
            className="rounded-full bg-[#173F32] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#285C49]"
          >
            Get Started
          </Link>
        </div>
      </nav>
    </header>
  );
};

export default Navbar;
