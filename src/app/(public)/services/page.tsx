import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Send } from "lucide-react";
import { SHOP_INFO } from "@/lib/mock-data";
import { formatUzs } from "@/lib/format";
import { getPublicCatalogData } from "@/lib/public-data";
import { ServicesCatalog } from "@/components/services/ServicesCatalog";
import { Reveal } from "@/components/ui/Reveal";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Услуги и прайс — NOIR ATELIER",
  description:
    "Полный каталог услуг премиального барбершопа NOIR ATELIER в Ташкенте: мужские стрижки, fade, моделирование бороды, королевское бритьё и уход.",
};

export default async function ServicesPage() {
  const catalog = await getPublicCatalogData();
  const minPrice =
    catalog.services.length > 0
      ? Math.min(...catalog.services.map((s) => s.priceUzs))
      : 0;
  const maxPrice =
    catalog.services.length > 0
      ? Math.max(...catalog.services.map((s) => s.priceUzs))
      : 0;

  return (
    <div className="bg-[#09090B] pb-24 pt-28 sm:pt-32 lg:pb-32 lg:pt-36">
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
        {/* Editorial Page Hero */}
        <section className="pb-14 lg:pb-20">
          <p className="font-mono-tech text-[11px] uppercase tracking-[0.2em] text-[#C8A26A]">
            01 / Прайс-лист и ритуалы
          </p>
          <div className="mt-4 grid grid-cols-1 items-end gap-8 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <h1 className="font-editorial text-[clamp(2.9rem,6vw,5.6rem)] font-medium leading-[0.94] tracking-[-0.025em] text-[#F4F1EA]">
                Услуги и <span className="italic text-[#C8A26A]">ритуалы</span>{" "}
                ателье
              </h1>
            </div>
            <p className="text-sm leading-relaxed text-[#9B9BA4] sm:text-base lg:col-span-4">
              Каждый визит включает персональную консультацию, мытьё головы и
              укладку. Итоговая стоимость может отличаться у Art Director.
            </p>
          </div>

          {/* Summary Rail */}
          <div className="hairline-t hairline-b mt-10 grid grid-cols-1 gap-6 py-5 sm:grid-cols-3">
            <div>
              <span className="block font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#9B9BA4]">
                Всего в каталоге
              </span>
              <span className="mt-1 block font-mono-tech text-lg text-[#F4F1EA]">
                {catalog.services.length} позиций
              </span>
            </div>
            <div>
              <span className="block font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#9B9BA4]">
                Диапазон цен
              </span>
              <span className="mt-1 block font-mono-tech text-lg text-[#C8A26A]">
                {formatUzs(minPrice)} — {formatUzs(maxPrice)}
              </span>
            </div>
            <div>
              <span className="block font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#9B9BA4]">
                Режим работы
              </span>
              <span className="mt-1 block font-mono-tech text-lg text-[#F4F1EA]">
                {SHOP_INFO.workingHours}
              </span>
            </div>
          </div>
        </section>

        {/* Interactive Catalog */}
        <ServicesCatalog
          categories={catalog.categories}
          services={catalog.services}
          barbers={catalog.barbers}
        />

        {/* Bottom CTA */}
        <Reveal className="mt-20 lg:mt-24">
          <div className="flex flex-col justify-between gap-8 border border-white/[0.08] bg-[#111114] p-7 sm:p-10 lg:flex-row lg:items-center">
            <div className="max-w-xl">
              <span className="font-mono-tech text-[10px] uppercase tracking-[0.2em] text-[#C8A26A]">
                Персональный подбор
              </span>
              <h2 className="mt-2 font-editorial text-3xl text-[#F4F1EA] sm:text-4xl">
                Нужна помощь с выбором услуги?
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#9B9BA4]">
                Напишите нашему ИИ-ассистенту в Telegram — он подскажет формат
                под ваши волосы и сразу подберёт свободное окно у нужного
                мастера.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/booking"
                className="inline-flex items-center gap-2 bg-[#C8A26A] px-6 py-3.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#09090B] transition-colors hover:bg-[#F4F1EA]"
              >
                Перейти к записи
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
              <a
                href={SHOP_INFO.telegramUrl}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex items-center gap-2 border border-white/[0.14] px-6 py-3.5 text-[11px] uppercase tracking-[0.18em] text-[#F4F1EA] transition-colors hover:border-[#C8A26A] hover:text-[#C8A26A]"
              >
                <Send className="h-3.5 w-3.5 text-[#C8A26A]" />
                Открыть Telegram-бот
              </a>
            </div>
          </div>
        </Reveal>
      </div>
    </div>
  );
}
