"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, Check, Clock, Sparkles } from "lucide-react";
import {
  BARBERS,
  SERVICE_CATEGORIES,
  SERVICES,
  type BarberItem,
  type ServiceCategoryItem,
  type ServiceItem,
} from "@/lib/mock-data";
import { formatDuration, formatUzs } from "@/lib/format";

function getBarbersForService(serviceId: string, barbersList: BarberItem[]) {
  return barbersList.filter(
    (barber) => barber.isActive && barber.serviceIds.includes(serviceId)
  );
}

function ServiceCard({
  service,
  barbersList,
  index,
}: {
  service: ServiceItem;
  barbersList: BarberItem[];
  index: number;
}) {
  const barbers = getBarbersForService(service.id, barbersList);

  return (
    <article className="group flex flex-col justify-between border border-white/[0.08] bg-[#111114] p-6 transition-colors duration-300 hover:border-[#C8A26A]/45 sm:p-8">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="font-mono-tech text-xs text-[#9B9BA4]">
              {String(index + 1).padStart(2, "0")}
            </span>
            {service.isPopular && (
              <span className="inline-flex items-center gap-1.5 border border-[#C8A26A]/40 bg-[#C8A26A]/10 px-2.5 py-0.5 font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#C8A26A]">
                <Sparkles className="h-3 w-3" />
                Популярное
              </span>
            )}
          </div>

          <span className="inline-flex items-center gap-1.5 font-mono-tech text-xs text-[#9B9BA4]">
            <Clock className="h-3.5 w-3.5 text-[#C8A26A]" />
            {formatDuration(service.durationMin)}
          </span>
        </div>

        <h3 className="mt-5 font-editorial text-3xl text-[#F4F1EA] transition-colors group-hover:text-[#F4F1EA] sm:text-4xl">
          {service.name}
        </h3>

        <p className="mt-3 text-sm leading-relaxed text-[#9B9BA4]">
          {service.description}
        </p>

        <ul className="hairline-t mt-6 grid grid-cols-1 gap-2.5 pt-5 sm:grid-cols-2">
          {service.includes.map((item) => (
            <li
              key={item}
              className="flex items-start gap-2.5 text-sm text-[#F4F1EA]/85"
            >
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#C8A26A]" />
              <span>{item}</span>
            </li>
          ))}
        </ul>

        {barbers.length > 0 && (
          <div className="mt-6 flex flex-wrap items-center gap-2">
            <span className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#9B9BA4]">
              Мастера:
            </span>
            {barbers.map((barber) => (
              <Link
                key={barber.id}
                href={`/barbers/${barber.slug}`}
                className="border border-white/[0.08] bg-[#18181B] px-2.5 py-1 text-[11px] text-[#F4F1EA]/80 transition-colors hover:border-[#C8A26A]/50 hover:text-[#C8A26A]"
              >
                {barber.name.split(" ")[0]}
              </Link>
            ))}
          </div>
        )}
      </div>

      <div className="hairline-t mt-7 flex flex-wrap items-end justify-between gap-4 pt-6">
        <div>
          <span className="block font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#9B9BA4]">
            Стоимость (базовая)
          </span>
          <span className="mt-1 block font-mono-tech text-2xl text-[#F4F1EA]">
            {formatUzs(service.priceUzs)}
          </span>
        </div>

        <Link
          href={`/booking?service=${service.slug}`}
          className="inline-flex items-center gap-2 bg-[#C8A26A] px-6 py-3.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#09090B] transition-colors duration-300 hover:bg-[#F4F1EA]"
        >
          Записаться
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </article>
  );
}

function CategoryBlock({
  category,
  categoryIndex,
  items,
  barbersList,
}: {
  category: ServiceCategoryItem;
  categoryIndex: number;
  items: ServiceItem[];
  barbersList: BarberItem[];
}) {
  return (
    <div className="space-y-8">
      <div className="hairline-b flex flex-wrap items-baseline justify-between gap-4 pb-4">
        <div className="flex items-baseline gap-4">
          <span className="font-mono-tech text-xs uppercase tracking-[0.2em] text-[#C8A26A]">
            {String(categoryIndex + 1).padStart(2, "0")}
          </span>
          <h2 className="font-editorial text-3xl text-[#F4F1EA] sm:text-4xl">
            {category.name}
          </h2>
        </div>
        <span className="font-mono-tech text-[11px] uppercase tracking-[0.16em] text-[#9B9BA4]">
          {items.length}{" "}
          {items.length === 1 ? "услуга" : items.length < 5 ? "услуги" : "услуг"}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {items.map((service, idx) => (
          <ServiceCard
            key={service.id}
            service={service}
            barbersList={barbersList}
            index={idx}
          />
        ))}
      </div>
    </div>
  );
}

interface ServicesCatalogProps {
  categories?: ServiceCategoryItem[];
  services?: ServiceItem[];
  barbers?: BarberItem[];
}

export function ServicesCatalog({
  categories = SERVICE_CATEGORIES,
  services = SERVICES,
  barbers = BARBERS,
}: ServicesCatalogProps) {
  const [activeCategory, setActiveCategory] = useState<string>("all");

  const visibleCategories =
    activeCategory === "all"
      ? categories
      : categories.filter((cat) => cat.slug === activeCategory);

  return (
    <div className="space-y-12">
      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => setActiveCategory("all")}
          className={`inline-flex items-center gap-2 border px-4 py-2.5 text-xs uppercase tracking-[0.16em] transition-colors duration-300 ${
            activeCategory === "all"
              ? "border-[#C8A26A] bg-[#C8A26A] font-semibold text-[#09090B]"
              : "border-white/[0.1] bg-[#111114] text-[#F4F1EA]/80 hover:border-[#C8A26A]/50 hover:text-[#F4F1EA]"
          }`}
        >
          Все услуги
          <span
            className={`font-mono-tech text-[10px] ${
              activeCategory === "all" ? "text-[#09090B]/70" : "text-[#9B9BA4]"
            }`}
          >
            {services.length}
          </span>
        </button>

        {categories.map((category) => {
          const count = services.filter(
            (service) => service.categoryId === category.id
          ).length;
          const isActive = activeCategory === category.slug;

          return (
            <button
              key={category.id}
              type="button"
              onClick={() => setActiveCategory(category.slug)}
              className={`inline-flex items-center gap-2 border px-4 py-2.5 text-xs uppercase tracking-[0.16em] transition-colors duration-300 ${
                isActive
                  ? "border-[#C8A26A] bg-[#C8A26A] font-semibold text-[#09090B]"
                  : "border-white/[0.1] bg-[#111114] text-[#F4F1EA]/80 hover:border-[#C8A26A]/50 hover:text-[#F4F1EA]"
              }`}
            >
              {category.name}
              <span
                className={`font-mono-tech text-[10px] ${
                  isActive ? "text-[#09090B]/70" : "text-[#9B9BA4]"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Grouped Services Grid */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeCategory}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          className="space-y-16"
        >
          {visibleCategories.map((category) => {
            const categoryIndex = categories.findIndex(
              (c) => c.id === category.id
            );
            const items = services.filter(
              (service) => service.categoryId === category.id
            ).sort((a, b) => a.sortOrder - b.sortOrder);

            return (
              <CategoryBlock
                key={category.id}
                category={category}
                categoryIndex={categoryIndex}
                items={items}
                barbersList={barbers}
              />
            );
          })}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
