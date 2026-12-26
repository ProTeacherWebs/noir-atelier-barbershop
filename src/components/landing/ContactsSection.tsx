"use client";

import Link from "next/link";
import { ArrowUpRight, Clock, MapPin, Phone, Send } from "lucide-react";
import { SHOP_INFO } from "@/lib/mock-data";
import { Reveal } from "@/components/ui/Reveal";

export function ContactsSection() {
  const osmEmbedUrl =
    "https://www.openstreetmap.org/export/embed.html?bbox=69.266%2C41.298%2C69.293%2C41.312&layer=mapnik&marker=41.3046%2C69.2797";

  return (
    <section className="hairline-t relative bg-[#09090B] py-24 lg:py-32">
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
        <Reveal className="mb-14">
          <p className="font-mono-tech text-[11px] uppercase tracking-[0.2em] text-[#C8A26A]">
            06 / Локация и контакты
          </p>
          <h2 className="mt-3 font-editorial text-[clamp(2.4rem,5vw,4.5rem)] font-medium leading-[0.98] tracking-[-0.02em] text-[#F4F1EA]">
            Ателье в центре Ташкента
          </h2>
        </Reveal>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Contact Details */}
          <Reveal className="flex flex-col justify-between border border-white/[0.08] bg-[#111114] p-7 sm:p-10 lg:col-span-5">
            <div className="space-y-7">
              <div className="flex items-start gap-4">
                <MapPin className="mt-1 h-4 w-4 shrink-0 text-[#C8A26A]" />
                <div>
                  <p className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#9B9BA4]">
                    Адрес
                  </p>
                  <p className="mt-1 text-base text-[#F4F1EA]">
                    {SHOP_INFO.city}, {SHOP_INFO.address}
                  </p>
                  <p className="mt-1 text-xs text-[#9B9BA4]">
                    {SHOP_INFO.landmark}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <Clock className="mt-1 h-4 w-4 shrink-0 text-[#C8A26A]" />
                <div>
                  <p className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#9B9BA4]">
                    Режим работы
                  </p>
                  <p className="mt-1 text-base text-[#F4F1EA]">
                    {SHOP_INFO.workingHours}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <Phone className="mt-1 h-4 w-4 shrink-0 text-[#C8A26A]" />
                <div>
                  <p className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#9B9BA4]">
                    Телефон
                  </p>
                  <a
                    href={SHOP_INFO.phoneHref}
                    className="mt-1 inline-block font-mono-tech text-base text-[#F4F1EA] transition-colors hover:text-[#C8A26A]"
                  >
                    {SHOP_INFO.phone}
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <Send className="mt-1 h-4 w-4 shrink-0 text-[#C8A26A]" />
                <div>
                  <p className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#9B9BA4]">
                    Telegram-бот и Mini App
                  </p>
                  <a
                    href={SHOP_INFO.telegramUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="mt-1 inline-flex items-center gap-1.5 text-base text-[#C8A26A] transition-opacity hover:opacity-80"
                  >
                    @{SHOP_INFO.telegramBotUsername}
                    <ArrowUpRight className="h-4 w-4" />
                  </a>
                </div>
              </div>
            </div>

            <div className="hairline-t mt-9 flex flex-wrap gap-3 pt-7">
              <Link
                href="/booking"
                className="flex-1 bg-[#C8A26A] px-6 py-3.5 text-center text-[11px] font-semibold uppercase tracking-[0.18em] text-[#09090B] transition-colors hover:bg-[#F4F1EA]"
              >
                Записаться
              </Link>
              <Link
                href="/contacts"
                className="flex-1 border border-white/[0.14] px-6 py-3.5 text-center text-[11px] uppercase tracking-[0.18em] text-[#F4F1EA] transition-colors hover:border-[#C8A26A] hover:text-[#C8A26A]"
              >
                Подробнее
              </Link>
            </div>
          </Reveal>

          {/* Dark Stylized Interactive Map */}
          <Reveal delay={0.08} className="lg:col-span-7">
            <div className="relative flex min-h-[380px] flex-col overflow-hidden border border-white/[0.08] bg-[#111114] lg:min-h-full">
              <iframe
                title="Карта расположения NOIR ATELIER в Ташкенте"
                src={osmEmbedUrl}
                loading="lazy"
                className="h-[380px] w-full flex-1 border-0 grayscale invert contrast-[0.92] brightness-[0.82] lg:h-full"
              />

              {/* Subtle architectural marker overlay */}
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="relative flex items-center justify-center">
                  <span className="absolute h-14 w-14 animate-ping rounded-full bg-[#C8A26A]/25" />
                  <span className="relative h-3.5 w-3.5 rounded-full border-2 border-[#09090B] bg-[#C8A26A] shadow-[0_0_20px_rgba(200,162,106,0.9)]" />
                </div>
              </div>

              {/* Bottom Map Action Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] bg-[#09090B]/90 px-5 py-4 backdrop-blur-md">
                <span className="font-mono-tech text-[11px] uppercase tracking-[0.14em] text-[#9B9BA4]">
                  {SHOP_INFO.coordinates}
                </span>
                <div className="flex flex-wrap items-center gap-4">
                  <a
                    href={SHOP_INFO.yandexMapsUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex items-center gap-1 text-xs uppercase tracking-[0.14em] text-[#F4F1EA] transition-colors hover:text-[#C8A26A]"
                  >
                    Яндекс Карты
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                  <a
                    href={SHOP_INFO.googleMapsUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex items-center gap-1 text-xs uppercase tracking-[0.14em] text-[#C8A26A] transition-opacity hover:opacity-80"
                  >
                    Google Maps
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
