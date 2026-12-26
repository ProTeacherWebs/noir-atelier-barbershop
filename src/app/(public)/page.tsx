import { HeroSection } from "@/components/landing/HeroSection";
import { PopularServicesSection } from "@/components/landing/PopularServicesSection";
import { BarbersPreviewSection } from "@/components/landing/BarbersPreviewSection";
import { AtmosphereBentoSection } from "@/components/landing/AtmosphereBentoSection";
import { ReviewsSliderSection } from "@/components/landing/ReviewsSliderSection";
import { ContactsSection } from "@/components/landing/ContactsSection";

export default function HomePage() {
  return (
    <>
      <HeroSection />
      <PopularServicesSection />
      <BarbersPreviewSection />
      <AtmosphereBentoSection />
      <ReviewsSliderSection />
      <ContactsSection />
    </>
  );
}
