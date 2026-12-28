"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, Check, Clock } from "lucide-react";
import { SERVICES, type ServiceItem } from "@/lib/mock-data";
import { formatDuration, formatUzs } from "@/lib/format";
import { Reveal } from "@/components/ui/Reveal";

interface PopularServicesSectionProps {
  services?: ServiceItem[];
}

export function PopularServicesSection({
  services = SERVICES,
}: PopularServicesSectionProps) {
  const popular = services.filter((service) => service.isPopular);
  const [activeId, setActiveId] = useState(popular[0]?.id ?? "");
  const activeService =
    popular.find((service) => service.id === activeId) ?? popular[0];

  if (!activeService) return null;

  return (
    <section className="hairline-t relative bg-[#09090B] py-24 lg:py-32">
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
        <Reveal className="mb-14 flex flex-col justify-between gap-6 md:flex-row md:items-end lg:mb-16">
          <div>
            <p className="font-mono-tech text-[11px] uppercase tracking-[0.2em] text-[#C8A26A]">
              02 / Прайс-лист
            </p>
            <h2 className="mt-3 font-editorial text-[clamp(2.4rem,5vw,4.5rem)] font-medium leading-[0.98] tracking-[-0.02em] text-[#F4F1EA]">
              Ключевые ритуалы
            </h2>
          </div>

          <Link
            href="/services"
            className="group inline-flex items-center gap-2 border-b border-white/20 pb-1.5 text-xs uppercase tracking-[0.18em] text-[#F4F1EA] transition-colors hover:border-[#C8A26A] hover:text-[#C8A26A]"
          >
            Все {services.length} услуг
            <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </Link>
        </Reveal>

        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Interactive Services List */}
          <div className="hairline-t lg:col-span-7">
            {popular.map((service, index) => {
              const isActive = service.id === activeService.id;
              return (
                <button
                  key={service.id}
                  type="button"
                  onMouseEnter={() => setActiveId(service.id)}
                  onFocus={() => setActiveId(service.id)}
                  onClick={() => setActiveId(service.id)}
                  className={`hairline-b group flex w-full items-center justify-between gap-4 py-6 text-left transition-colors duration-300 ${
                    isActive ? "bg-[#111114]/70 px-4 sm:px-5" : "px-1 hover:bg-[#111114]/35 sm:px-3"
                  }`}
                >
                  <div className="flex min-w-0 items-baseline gap-4 sm:gap-6">
                    <span
                      className={`font-mono-tech text-xs transition-colors ${
                        isActive ? "text-[#C8A26A]" : "text-[#9B9BA4]"
                      }`}
                    >
                      0{index + 1}
                    </span>
                    <div className="min-w-0">
                      <p
                        className={`font-editorial text-2xl transition-colors sm:text-3xl ${
                          isActive
                            ? "text-[#F4F1EA]"
                            : "text-[#F4F1EA]/75 group-hover:text-[#F4F1EA]"
                        }`}
                      >
                        {service.name}
                      </p>
                      <p className="mt-1 flex items-center gap-2 font-mono-tech text-[11px] uppercase tracking-[0.1em] text-[#9B9BA4]">
                        <Clock className="h-3 w-3 text-[#C8A26A]" />
                        {formatDuration(service.durationMin)}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-4">
                    <span
                      className={`font-mono-tech text-sm transition-colors sm:text-base ${
                        isActive ? "text-[#C8A26A]" : "text-[#F4F1EA]/85"
                      }`}
                    >
                      {formatUzs(service.priceUzs)}
                    </span>
                    <ArrowUpRight
                      className={`hidden h-4 w-4 transition-all duration-300 sm:block ${
                        isActive
                          ? "translate-x-0 text-[#C8A26A] opacity-100"
                          : "-translate-x-1 text-[#9B9BA4] opacity-0 group-hover:translate-x-0 group-hover:opacity-60"
                      }`}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Sticky Preview Panel */}
          <div className="lg:col-span-5">
            <div className="border border-white/[0.08] bg-[#111114] p-7 sm:p-9 lg:sticky lg:top-28">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeService.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                >
                  <div className="flex items-center justify-between gap-4">
                    <span className="font-mono-tech text-[11px] uppercase tracking-[0.18em] text-[#C8A26A]">
                      Включено в ритуал
                    </span>
                    <span className="font-mono-tech text-xs text-[#9B9BA4]">
                      {formatDuration(activeService.durationMin)}
                    </span>
                  </div>

                  <h3 className="mt-4 font-editorial text-3xl text-[#F4F1EA] sm:text-4xl">
                    {activeService.name}
                  </h3>

                  <p className="mt-4 text-sm leading-relaxed text-[#9B9BA4]">
                    {activeService.description}
                  </p>

                  <ul className="hairline-t mt-7 space-y-3 pt-6">
                    {activeService.includes.map((item) => (
                      <li
                        key={item}
                        className="flex items-start gap-3 text-sm text-[#F4F1EA]/85"
                      >
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#C8A26A]" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="hairline-t mt-8 flex items-end justify-between gap-4 pt-6">
                    <div>
                      <span className="block font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#9B9BA4]">
                        Стоимость
                      </span>
                      <span className="mt-1 block font-mono-tech text-2xl text-[#F4F1EA]">
                        {formatUzs(activeService.priceUzs)}
                      </span>
                    </div>

                    <Link
                      href={`/booking?service=${activeService.slug}`}
                      className="inline-flex items-center gap-2 bg-[#C8A26A] px-6 py-3.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#09090B] transition-colors duration-300 hover:bg-[#F4F1EA]"
                    >
                      Записаться
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
