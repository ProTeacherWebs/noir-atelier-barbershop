import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Award, Compass, FileText } from "lucide-react";
import { getPublicCatalogData } from "@/lib/public-data";
import { BarbersDirectory } from "@/components/barbers/BarbersDirectory";
import { Reveal } from "@/components/ui/Reveal";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Мастера — NOIR ATELIER",
  description:
    "Команда ведущих барберов NOIR ATELIER в Ташкенте: портфолио, рейтинг, специализации, ближайшие слоты и онлайн-запись к мастеру.",
};

const CRAFT_STANDARDS = [
  {
    icon: Compass,
    title: "Геометрическая точность",
    description:
      "Каждая форма подбирается под пропорции лица, плотность и направление роста волос, чтобы стрижка держалась до 3–4 недель.",
  },
  {
    icon: Award,
    title: "Стаж от 6 лет",
    description:
      "В команде работают только мастера с подтверждённой практикой, регулярными обучениями и средним рейтингом не ниже 4.95.",
  },
  {
    icon: FileText,
    title: "Персональная карта",
    description:
      "В личном кабинете мастера хранится история ваших визитов и приватные заметки по насадкам, длине и стайлингу.",
  },
];

export default async function BarbersPage() {
  const catalog = await getPublicCatalogData();

  return (
    <div className="bg-[#09090B] pb-24 pt-28 sm:pt-32 lg:pb-32 lg:pt-36">
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
        {/* Editorial Hero */}
        <section className="hairline-b pb-14 lg:pb-16">
          <p className="font-mono-tech text-[11px] uppercase tracking-[0.2em] text-[#C8A26A]">
            01 / Команда ателье
          </p>
          <div className="mt-4 grid grid-cols-1 items-end gap-8 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <h1 className="font-editorial text-[clamp(2.9rem,6vw,5.6rem)] font-medium leading-[0.94] tracking-[-0.025em] text-[#F4F1EA]">
                Мастера <span className="italic text-[#C8A26A]">NOIR ATELIER</span>
              </h1>
            </div>
            <p className="text-sm leading-relaxed text-[#9B9BA4] sm:text-base lg:col-span-4">
              {catalog.barbers.length} специалистов с разным почерком — от
              строгой архитектуры и удлинённых форм ножницами до безупречного
              skin fade и влажного бритья.
            </p>
          </div>
        </section>

        {/* Directory */}
        <section className="pt-12">
          <BarbersDirectory
            barbers={catalog.barbers}
            categories={catalog.categories}
            services={catalog.services}
          />
        </section>

        {/* Craft Standards */}
        <section className="hairline-t mt-20 pt-14 lg:mt-24">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
            {CRAFT_STANDARDS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <Reveal key={item.title} delay={idx * 0.08}>
                  <div className="space-y-3 border border-white/[0.08] bg-[#111114] p-7">
                    <Icon className="h-5 w-5 text-[#C8A26A]" strokeWidth={1.5} />
                    <h2 className="font-editorial text-2xl text-[#F4F1EA]">
                      {item.title}
                    </h2>
                    <p className="text-sm leading-relaxed text-[#9B9BA4]">
                      {item.description}
                    </p>
                  </div>
                </Reveal>
              );
            })}
          </div>

          <Reveal delay={0.16} className="mt-12 flex flex-col items-start justify-between gap-6 border border-white/[0.08] bg-[#111114] p-7 sm:flex-row sm:items-center sm:p-9">
            <div>
              <p className="font-mono-tech text-[10px] uppercase tracking-[0.2em] text-[#C8A26A]">
                Быстрая запись
              </p>
              <p className="mt-2 font-editorial text-2xl text-[#F4F1EA] sm:text-3xl">
                Не уверены, к кому записаться? Выберите услугу и ближайший слот.
              </p>
            </div>
            <Link
              href="/booking"
              className="inline-flex shrink-0 items-center gap-2 bg-[#C8A26A] px-6 py-3.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#09090B] transition-colors hover:bg-[#F4F1EA]"
            >
              Выбрать свободное окно
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </Reveal>
        </section>
      </div>
    </div>
  );
}
