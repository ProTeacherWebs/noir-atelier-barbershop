"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Star } from "lucide-react";
import { BARBERS, type BarberItem } from "@/lib/mock-data";
import { Reveal } from "@/components/ui/Reveal";

interface BarbersPreviewSectionProps {
  barbers?: BarberItem[];
}

export function BarbersPreviewSection({
  barbers = BARBERS,
}: BarbersPreviewSectionProps) {
  const preview = barbers.slice(0, 4);
  return (
    <section className="hairline-t relative bg-[#09090B] py-24 lg:py-32">
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
        <Reveal className="mb-14 flex flex-col justify-between gap-6 md:flex-row md:items-end lg:mb-16">
          <div>
            <p className="font-mono-tech text-[11px] uppercase tracking-[0.2em] text-[#C8A26A]">
              03 / Команда
            </p>
            <h2 className="mt-3 font-editorial text-[clamp(2.4rem,5vw,4.5rem)] font-medium leading-[0.98] tracking-[-0.02em] text-[#F4F1EA]">
              Мастера ателье
            </h2>
          </div>

          <Link
            href="/barbers"
            className="group inline-flex items-center gap-2 border-b border-white/20 pb-1.5 text-xs uppercase tracking-[0.18em] text-[#F4F1EA] transition-colors hover:border-[#C8A26A] hover:text-[#C8A26A]"
          >
            Все мастера ({barbers.length})
            <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </Link>
        </Reveal>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {preview.map((barber, index) => (
            <Reveal key={barber.id} delay={index * 0.08}>
              <article className="group flex h-full flex-col border border-white/[0.08] bg-[#111114] transition-colors duration-500 hover:border-[#C8A26A]/45">
                <Link
                  href={`/barbers/${barber.slug}`}
                  className="relative aspect-[3/4] w-full overflow-hidden bg-[#18181B]"
                >
                  <Image
                    src={barber.avatarUrl}
                    alt={`${barber.name} — ${barber.grade} NOIR ATELIER`}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                    className="object-cover object-top grayscale transition-all duration-700 ease-out group-hover:scale-[1.04] group-hover:grayscale-0"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#111114] via-transparent to-transparent opacity-80" />

                  <div className="absolute left-3.5 top-3.5 flex items-center gap-1 border border-white/[0.12] bg-[#09090B]/75 px-2.5 py-1 backdrop-blur-md">
                    <Star className="h-3 w-3 fill-[#C8A26A] text-[#C8A26A]" />
                    <span className="font-mono-tech text-[11px] text-[#F4F1EA]">
                      {barber.rating.toFixed(2)}
                    </span>
                  </div>

                  <div className="absolute bottom-3.5 left-3.5 right-3.5 flex items-center justify-between border border-white/[0.1] bg-[#09090B]/75 px-3 py-2 backdrop-blur-md">
                    <span className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[#9B9BA4]">
                      Ближайший слот
                    </span>
                    <span className="font-mono-tech text-[11px] text-[#C8A26A]">
                      {barber.nextSlotLabel}
                    </span>
                  </div>
                </Link>

                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#C8A26A]">
                      {barber.grade}
                    </span>
                    <span className="font-mono-tech text-[10px] uppercase tracking-[0.1em] text-[#9B9BA4]">
                      Стаж {barber.experienceYears} лет
                    </span>
                  </div>

                  <h3 className="mt-2 font-editorial text-2xl text-[#F4F1EA]">
                    {barber.name}
                  </h3>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {barber.specialties.slice(0, 2).map((tag) => (
                      <span
                        key={tag}
                        className="border border-white/[0.08] bg-[#18181B] px-2.5 py-1 text-[11px] text-[#9B9BA4]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>

                  <div className="mt-auto grid grid-cols-2 gap-2 pt-5">
                    <Link
                      href={`/barbers/${barber.slug}`}
                      className="border border-white/[0.12] py-2.5 text-center text-[11px] uppercase tracking-[0.14em] text-[#F4F1EA] transition-colors hover:border-[#F4F1EA]/40"
                    >
                      Профиль
                    </Link>
                    <Link
                      href={`/booking?barber=${barber.slug}`}
                      className="bg-[#F4F1EA] py-2.5 text-center text-[11px] font-semibold uppercase tracking-[0.14em] text-[#09090B] transition-colors hover:bg-[#C8A26A]"
                    >
                      Запись
                    </Link>
                  </div>
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
