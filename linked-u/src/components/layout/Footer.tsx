
import Logo from "./Logo";

const Footer = () => {
  return (
    <footer className="bg-[#173F32] px-6 py-14 text-white">
      <div className="mx-auto grid max-w-7xl gap-10 md:grid-cols-3">
        <div>
          <Logo light />

          <p className="mt-5 max-w-sm leading-7 text-gray-300">
            Supporting Tunisian students in preparing for their
            academic journey in Germany.
          </p>
        </div>

        <div>
          <h3 className="font-bold">Quick Links</h3>

          <div className="mt-5 flex flex-col gap-3 text-sm text-gray-300">
            <a href="#about">About</a>
            <a href="#services">Services</a>
            <a href="#universities">Universities</a>
            <a href="#partners">Partners</a>
          </div>
        </div>

        <div>
          <h3 className="font-bold">Contact</h3>

          <p className="mt-5 text-sm leading-7 text-gray-300">
            Have questions about your journey?
            <br />
            Contact the Headaway team.
          </p>

          <a
            href="mailto:contact@Headway.tn"
            className="mt-3 inline-block text-sm text-[#D8EE91]"
          >
            contact@linkedu.tn
          </a>
        </div>
      </div>

      <div className="mx-auto mt-14 max-w-7xl border-t border-white/20 pt-7 text-center text-sm text-gray-400">
        © {new Date().getFullYear()} Headaway. All rights reserved.
      </div>
    </footer>
  );
};

export default Footer;
