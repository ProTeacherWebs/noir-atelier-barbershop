"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, Star } from "lucide-react";
import {
  BARBERS,
  SERVICE_CATEGORIES,
  SERVICES,
  type BarberItem,
  type ServiceCategoryItem,
  type ServiceItem,
} from "@/lib/mock-data";

interface BarbersDirectoryProps {
  barbers?: BarberItem[];
  categories?: ServiceCategoryItem[];
  services?: ServiceItem[];
}

export function BarbersDirectory({
  barbers = BARBERS,
  categories = SERVICE_CATEGORIES,
  services = SERVICES,
}: BarbersDirectoryProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>("all");

  const activeBarbers = barbers
    .filter((barber) => barber.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const filteredBarbers =
    selectedCategory === "all"
      ? activeBarbers
      : activeBarbers.filter((barber) =>
          barber.serviceIds.some((serviceId) => {
            const service = services.find((s) => s.id === serviceId);
            return service?.categorySlug === selectedCategory;
          })
        );

  return (
    <div className="space-y-10">
      {/* Direction Filter Pills */}
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => setSelectedCategory("all")}
          className={`inline-flex items-center gap-2 border px-4 py-2.5 text-xs uppercase tracking-[0.16em] transition-colors duration-300 ${
            selectedCategory === "all"
              ? "border-[#C8A26A] bg-[#C8A26A] font-semibold text-[#09090B]"
              : "border-white/[0.1] bg-[#111114] text-[#F4F1EA]/80 hover:border-[#C8A26A]/50 hover:text-[#F4F1EA]"
          }`}
        >
          Все мастера
          <span
            className={`font-mono-tech text-[10px] ${
              selectedCategory === "all" ? "text-[#09090B]/70" : "text-[#9B9BA4]"
            }`}
          >
            {activeBarbers.length}
          </span>
        </button>

        {categories.map((category) => {
          const isActive = selectedCategory === category.slug;
          return (
            <button
              key={category.id}
              type="button"
              onClick={() => setSelectedCategory(category.slug)}
              className={`border px-4 py-2.5 text-xs uppercase tracking-[0.16em] transition-colors duration-300 ${
                isActive
                  ? "border-[#C8A26A] bg-[#C8A26A] font-semibold text-[#09090B]"
                  : "border-white/[0.1] bg-[#111114] text-[#F4F1EA]/80 hover:border-[#C8A26A]/50 hover:text-[#F4F1EA]"
              }`}
            >
              {category.name}
            </button>
          );
        })}
      </div>

      {/* 2-Column Editorial Grid */}
      <AnimatePresence mode="wait">
        <motion.div
          key={selectedCategory}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          className="grid grid-cols-1 gap-8 lg:grid-cols-2"
        >
          {filteredBarbers.map((barber) => (
            <article
              key={barber.id}
              className="group flex flex-col overflow-hidden border border-white/[0.08] bg-[#111114] transition-colors duration-500 hover:border-[#C8A26A]/45 sm:flex-row"
            >
              {/* Portrait */}
              <Link
                href={`/barbers/${barber.slug}`}
                className="relative aspect-[3/4] w-full shrink-0 overflow-hidden bg-[#18181B] sm:aspect-auto sm:min-h-[340px] sm:w-56 md:w-64"
              >
                <Image
                  src={barber.avatarUrl}
                  alt={`${barber.name} — ${barber.grade} NOIR ATELIER`}
                  fill
                  sizes="(max-width: 640px) 100vw, 256px"
                  className="object-cover object-top grayscale transition-all duration-700 ease-out group-hover:scale-[1.04] group-hover:grayscale-0"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#09090B]/85 via-transparent to-transparent" />

                <div className="absolute left-3.5 top-3.5 flex items-center gap-1 border border-white/[0.12] bg-[#09090B]/75 px-2.5 py-1 backdrop-blur-md">
                  <Star className="h-3 w-3 fill-[#C8A26A] text-[#C8A26A]" />
                  <span className="font-mono-tech text-[11px] text-[#F4F1EA]">
                    {barber.rating.toFixed(2)}
                  </span>
                </div>

                <div className="absolute bottom-3.5 left-3.5 right-3.5 border border-white/[0.1] bg-[#09090B]/80 px-3 py-2 backdrop-blur-md">
                  <span className="block font-mono-tech text-[9px] uppercase tracking-[0.16em] text-[#9B9BA4]">
                    Ближайший слот
                  </span>
                  <span className="mt-0.5 block font-mono-tech text-[11px] text-[#C8A26A]">
                    {barber.nextSlotLabel}
                  </span>
                </div>
              </Link>

              {/* Editorial Info */}
              <div className="flex flex-1 flex-col justify-between p-6 sm:p-7">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#C8A26A]">
                      {barber.grade}
                    </span>
                    <span className="font-mono-tech text-[10px] uppercase tracking-[0.12em] text-[#9B9BA4]">
                      Стаж {barber.experienceYears} лет · {barber.reviewsCount}{" "}
                      отзывов
                    </span>
                  </div>

                  <h2 className="mt-2.5 font-editorial text-3xl text-[#F4F1EA] sm:text-[2.15rem]">
                    <Link
                      href={`/barbers/${barber.slug}`}
                      className="transition-colors hover:text-[#C8A26A]"
                    >
                      {barber.name}
                    </Link>
                  </h2>

                  <p className="mt-3 text-sm leading-relaxed text-[#9B9BA4]">
                    {barber.bio}
                  </p>

                  <div className="mt-5 flex flex-wrap gap-1.5">
                    {barber.specialties.map((tag) => (
                      <span
                        key={tag}
                        className="border border-white/[0.08] bg-[#18181B] px-2.5 py-1 text-[11px] text-[#F4F1EA]/75"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="hairline-t mt-7 grid grid-cols-2 gap-3 pt-5">
                  <Link
                    href={`/barbers/${barber.slug}`}
                    className="inline-flex items-center justify-center gap-1.5 border border-white/[0.14] py-3 text-[11px] uppercase tracking-[0.15em] text-[#F4F1EA] transition-colors hover:border-[#C8A26A] hover:text-[#C8A26A]"
                  >
                    Подробнее
                  </Link>
                  <Link
                    href={`/booking?barber=${barber.slug}`}
                    className="inline-flex items-center justify-center gap-1.5 bg-[#C8A26A] py-3 text-[11px] font-semibold uppercase tracking-[0.15em] text-[#09090B] transition-colors hover:bg-[#F4F1EA]"
                  >
                    Записаться
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
