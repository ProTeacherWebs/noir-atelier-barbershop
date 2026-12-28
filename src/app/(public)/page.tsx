import { HeroSection } from "@/components/landing/HeroSection";
import { PopularServicesSection } from "@/components/landing/PopularServicesSection";
import { BarbersPreviewSection } from "@/components/landing/BarbersPreviewSection";
import { AtmosphereBentoSection } from "@/components/landing/AtmosphereBentoSection";
import { ReviewsSliderSection } from "@/components/landing/ReviewsSliderSection";
import { ContactsSection } from "@/components/landing/ContactsSection";
import { getPublicCatalogData } from "@/lib/public-data";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const catalog = await getPublicCatalogData();
  const featuredBarber = catalog.barbers[0];

  return (
    <>
      <HeroSection featuredBarber={featuredBarber} stats={catalog.stats} />
      <PopularServicesSection services={catalog.services} />
      <BarbersPreviewSection barbers={catalog.barbers} />
      <AtmosphereBentoSection />
      <ReviewsSliderSection
        reviews={catalog.reviews}
        averageRating={catalog.averageRating}
      />
      <ContactsSection />
    </>
  );
}
