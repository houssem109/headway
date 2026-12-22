"use client";

import { useLanguage } from "@/components/language/LanguageProvider";
import Logo from "./Logo";

const Footer = () => {
  const { dictionary } = useLanguage();

  return (
    <footer className="bg-band px-4 py-14 text-band-text md:px-6">
      <div className="mx-auto grid max-w-7xl gap-10 md:grid-cols-3">
        <div>
          <Logo light />

          <p className="mt-5 max-w-sm leading-7 text-band-muted">
            {dictionary.footer.description}
          </p>
        </div>

        <div>
          <h3 className="font-bold">{dictionary.footer.quickLinks}</h3>

          <div className="mt-5 flex flex-col gap-3 text-sm text-band-muted">
            <a href="#about">{dictionary.nav.about}</a>
            <a href="#services">{dictionary.nav.services}</a>
            <a href="#universities">{dictionary.nav.universities}</a>
            <a href="#partners">{dictionary.nav.partners}</a>
          </div>
        </div>

        <div>
          <h3 className="font-bold">{dictionary.footer.contact}</h3>

          <p className="mt-5 text-sm leading-7 text-band-muted">
            {dictionary.footer.contactText}
            <br />
            {dictionary.footer.contactCta}
          </p>

          <a
            href="mailto:contact@Headway.tn"
            className="mt-3 inline-block text-sm text-accent"
          >
            {dictionary.footer.email}
          </a>
        </div>
      </div>

      <div className="mx-auto mt-14 max-w-7xl border-t border-white/20 pt-7 text-center text-sm text-band-muted">
        © {new Date().getFullYear()} Headaway. {dictionary.footer.rights}
      </div>
    </footer>
  );
};

export default Footer;
