import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowUpRight,
  Bot,
  Clock,
  MapPin,
  Phone,
  Send,
} from "lucide-react";
import { SHOP_INFO } from "@/lib/mock-data";
import { Reveal } from "@/components/ui/Reveal";
import { TashkentStatusCard } from "@/components/contacts/TashkentStatusCard";

export const metadata: Metadata = {
  title: "Контакты — NOIR ATELIER",
  description:
    "Адрес, режим работы, телефон, интерактивная карта и ссылки на Telegram-бота и Mini App барбершопа NOIR ATELIER в Ташкенте.",
};

export default function ContactsPage() {
  const osmEmbedUrl =
    "https://www.openstreetmap.org/export/embed.html?bbox=69.266%2C41.298%2C69.293%2C41.312&layer=mapnik&marker=41.3046%2C69.2797";

  return (
    <div className="bg-[#09090B] pb-24 pt-28 sm:pt-32 lg:pb-32 lg:pt-36">
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
        {/* Editorial Hero */}
        <section className="pb-12 lg:pb-16">
          <p className="font-mono-tech text-[11px] uppercase tracking-[0.2em] text-[#C8A26A]">
            01 / Контакты и локация
          </p>
          <div className="mt-4 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <h1 className="font-editorial text-[clamp(2.9rem,6vw,5.6rem)] font-medium leading-[0.94] tracking-[-0.025em] text-[#F4F1EA]">
              Ателье в центре <span className="italic text-[#C8A26A]">Ташкента</span>
            </h1>
            <TashkentStatusCard />
          </div>
        </section>

        {/* 3-Column Contact Cards */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Reveal className="flex flex-col justify-between border border-white/[0.08] bg-[#111114] p-7 sm:p-8">
            <div>
              <MapPin className="h-5 w-5 text-[#C8A26A]" strokeWidth={1.5} />
              <p className="mt-5 font-mono-tech text-[10px] uppercase tracking-[0.2em] text-[#9B9BA4]">
                Адрес и ориентир
              </p>
              <h2 className="mt-2 font-editorial text-3xl text-[#F4F1EA]">
                {SHOP_INFO.address}
              </h2>
              <p className="mt-2 text-sm text-[#9B9BA4]">
                {SHOP_INFO.city}, {SHOP_INFO.landmark}.
              </p>
              <p className="mt-4 text-xs leading-relaxed text-[#9B9BA4]">
                Удобный заезд с улицы Тараса Шевченко, рядом гостевая парковка
                и станции метро «Минг Урик» / «Космонавтов».
              </p>
            </div>
            <p className="hairline-t mt-6 pt-4 font-mono-tech text-[11px] text-[#9B9BA4]">
              {SHOP_INFO.coordinates}
            </p>
          </Reveal>

          <Reveal
            delay={0.06}
            className="flex flex-col justify-between border border-white/[0.08] bg-[#111114] p-7 sm:p-8"
          >
            <div>
              <div className="flex items-center gap-3 text-[#C8A26A]">
                <Phone className="h-5 w-5" strokeWidth={1.5} />
                <Clock className="h-5 w-5" strokeWidth={1.5} />
              </div>
              <p className="mt-5 font-mono-tech text-[10px] uppercase tracking-[0.2em] text-[#9B9BA4]">
                Телефон и режим работы
              </p>
              <a
                href={SHOP_INFO.phoneHref}
                className="mt-2 block font-mono-tech text-2xl text-[#F4F1EA] transition-colors hover:text-[#C8A26A]"
              >
                {SHOP_INFO.phone}
              </a>
              <p className="mt-3 text-sm text-[#F4F1EA]/85">
                {SHOP_INFO.workingHours}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-[#9B9BA4]">
                Работаем без выходных. Если вы опаздываете более чем на 15
                минут, предупредите администратора по телефону или в Telegram.
              </p>
            </div>
            <div className="hairline-t mt-6 pt-4">
              <a
                href={SHOP_INFO.phoneHref}
                className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.16em] text-[#C8A26A] hover:opacity-80"
              >
                Позвонить в ателье
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            </div>
          </Reveal>

          <Reveal
            delay={0.12}
            className="flex flex-col justify-between border border-[#C8A26A]/35 bg-[#111114] p-7 sm:p-8"
          >
            <div>
              <div className="flex items-center gap-3 text-[#C8A26A]">
                <Send className="h-5 w-5" strokeWidth={1.5} />
                <Bot className="h-5 w-5" strokeWidth={1.5} />
              </div>
              <p className="mt-5 font-mono-tech text-[10px] uppercase tracking-[0.2em] text-[#C8A26A]">
                Telegram-бот, Mini App и ИИ
              </p>
              <h2 className="mt-2 font-editorial text-3xl text-[#F4F1EA]">
                @{SHOP_INFO.telegramBotUsername}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#9B9BA4]">
                Записывайте себя в пару кликов через Telegram Mini App или
                напишите ИИ-ассистенту обычным текстом с возможностью оплаты
                через Paycom (Payme).
              </p>
            </div>
            <div className="hairline-t mt-6 flex flex-wrap gap-3 pt-4">
              <a
                href={SHOP_INFO.telegramUrl}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex flex-1 items-center justify-center gap-1.5 bg-[#C8A26A] px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#09090B] transition-colors hover:bg-[#F4F1EA]"
              >
                Открыть бот
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
              <a
                href={SHOP_INFO.telegramUrl}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex flex-1 items-center justify-center gap-1.5 border border-white/[0.14] px-4 py-3 text-[11px] uppercase tracking-[0.16em] text-[#F4F1EA] transition-colors hover:border-[#C8A26A] hover:text-[#C8A26A]"
              >
                Mini App
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            </div>
          </Reveal>
        </section>

        {/* Full-width Stylized Interactive Map */}
        <Reveal delay={0.08} className="mt-10">
          <div className="relative overflow-hidden border border-white/[0.08] bg-[#111114]">
            <iframe
              title="Карта расположения NOIR ATELIER в Ташкенте"
              src={osmEmbedUrl}
              loading="lazy"
              className="h-[440px] w-full border-0 grayscale invert contrast-[0.92] brightness-[0.82] lg:h-[520px]"
            />

            <div className="pointer-events-none absolute inset-0 flex items-center justify-center pb-14">
              <div className="relative flex items-center justify-center">
                <span className="absolute h-16 w-16 animate-ping rounded-full bg-[#C8A26A]/25" />
                <span className="relative h-4 w-4 rounded-full border-2 border-[#09090B] bg-[#C8A26A] shadow-[0_0_24px_rgba(200,162,106,0.9)]" />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.08] bg-[#09090B]/95 px-6 py-4 backdrop-blur-md">
              <span className="font-mono-tech text-[11px] uppercase tracking-[0.14em] text-[#9B9BA4]">
                {SHOP_INFO.address} · {SHOP_INFO.coordinates}
              </span>
              <div className="flex flex-wrap items-center gap-5">
                <a
                  href={SHOP_INFO.yandexMapsUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.16em] text-[#F4F1EA] transition-colors hover:text-[#C8A26A]"
                >
                  Яндекс Карты
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
                <a
                  href={SHOP_INFO.googleMapsUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.16em] text-[#C8A26A] transition-opacity hover:opacity-80"
                >
                  Google Maps
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          </div>
        </Reveal>

        {/* Bottom CTA Strip */}
        <Reveal delay={0.1} className="mt-10">
          <div className="flex flex-col items-start justify-between gap-6 border border-white/[0.08] bg-[#111114] p-7 sm:flex-row sm:items-center sm:p-9">
            <div>
              <p className="font-mono-tech text-[10px] uppercase tracking-[0.2em] text-[#C8A26A]">
                Онлайн-запись
              </p>
              <p className="mt-1.5 font-editorial text-2xl text-[#F4F1EA] sm:text-3xl">
                Выберите свободный слот прямо сейчас — без звонков и ожидания.
              </p>
            </div>
            <Link
              href="/booking"
              className="inline-flex shrink-0 items-center gap-2 bg-[#C8A26A] px-7 py-3.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#09090B] transition-colors hover:bg-[#F4F1EA]"
            >
              Записаться онлайн
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </Reveal>
      </div>
    </div>
  );
}
