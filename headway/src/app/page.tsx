
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";

import HeroSection from "@/components/sections/HeroSection";
import TrustSection from "@/components/sections/TrustSection";
import AboutSection from "@/components/sections/AboutSection";
import ServicesSection from "@/components/sections/ServicesSection";
import UniversitiesSection from "@/components/sections/UniversitiesSection";
import SponsorsSection from "@/components/sections/SponsorsSection";
import CTASection from "@/components/sections/CTASection";

export default function HomePage() {
  return (
    <div className="home-brand">
      <Navbar />

      <main>
        <HeroSection />
        <TrustSection />
        <AboutSection />
        <ServicesSection />
        <UniversitiesSection />
        <SponsorsSection />
        <CTASection />
      </main>

      <Footer />
    </div>
  );
}
