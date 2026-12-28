import { getPublicCatalogData } from "@/lib/public-data";
import { TelegramMiniApp } from "@/components/tg/TelegramMiniApp";

export const dynamic = "force-dynamic";

export default async function TelegramMiniAppPage() {
  const catalog = await getPublicCatalogData();

  return (
    <TelegramMiniApp
      categories={catalog.categories}
      services={catalog.services}
      barbers={catalog.barbers}
    />
  );
}
