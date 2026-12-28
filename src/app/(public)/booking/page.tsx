import { Suspense } from "react";
import type { Metadata } from "next";
import { getPublicCatalogData } from "@/lib/public-data";
import { BookingWizard } from "@/components/booking/BookingWizard";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Онлайн-запись — NOIR ATELIER",
  description:
    "Пошаговая онлайн-запись в премиальный барбершоп NOIR ATELIER в Ташкенте: выбор услуги, мастера, свободного времени и напоминаний в Telegram.",
};

function BookingSkeleton() {
  return (
    <div className="space-y-8">
      <div className="h-14 animate-pulse border border-white/[0.06] bg-[#111114]" />
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="h-[460px] animate-pulse border border-white/[0.06] bg-[#111114] lg:col-span-8" />
        <div className="h-[340px] animate-pulse border border-white/[0.06] bg-[#111114] lg:col-span-4" />
      </div>
    </div>
  );
}

export default async function BookingPage() {
  const catalog = await getPublicCatalogData();

  return (
    <div className="bg-[#09090B] pb-24 pt-28 sm:pt-32 lg:pb-32 lg:pt-36">
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
        <section className="pb-10 lg:pb-12">
          <p className="font-mono-tech text-[11px] uppercase tracking-[0.2em] text-[#C8A26A]">
            01 / Онлайн-запись
          </p>
          <div className="mt-4 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <h1 className="font-editorial text-[clamp(2.8rem,5.6vw,5rem)] font-medium leading-[0.95] tracking-[-0.025em] text-[#F4F1EA]">
              Запись в <span className="italic text-[#C8A26A]">ателье</span>
            </h1>
            <p className="max-w-md text-sm leading-relaxed text-[#9B9BA4]">
              Выберите услугу, мастера и удобное окно по времени Ташкента.
              Защита от двойных записей работает в реальном времени.
            </p>
          </div>
        </section>

        <Suspense fallback={<BookingSkeleton />}>
          <BookingWizard
            categories={catalog.categories}
            services={catalog.services}
            barbers={catalog.barbers}
          />
        </Suspense>
      </div>
    </div>
  );
}
