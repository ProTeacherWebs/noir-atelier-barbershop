"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Bot, CreditCard, ShieldCheck, Sparkles } from "lucide-react";
import { SHOP_INFO } from "@/lib/mock-data";
import { Reveal } from "@/components/ui/Reveal";

const PILLARS = [
  {
    icon: ShieldCheck,
    title: "Стерильность медицинского класса",
    description:
      "Четырёхступенчатая обработка инструмента и индивидуальные одноразовые лезвия для каждого гостя.",
  },
  {
    icon: Sparkles,
    title: "Авторская косметика и сервис",
    description:
      "Средства без спирта и тяжёлых отдушек, горячие полотенца, specialty-эспрессо и спокойный плейлист.",
  },
  {
    icon: CreditCard,
    title: "Умное бронирование без накладок",
    description:
      "Защита от двойного бронирования на уровне базы данных, напоминания за 24 ч и 1 ч, оплата через Payme.",
  },
];

export function AtmosphereBentoSection() {
  return (
    <section className="hairline-t relative bg-[#09090B] py-24 lg:py-32">
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
        <Reveal className="mb-14 flex flex-col justify-between gap-6 md:flex-row md:items-end lg:mb-16">
          <div>
            <p className="font-mono-tech text-[11px] uppercase tracking-[0.2em] text-[#C8A26A]">
              04 / Атмосфера и сервис
            </p>
            <h2 className="mt-3 font-editorial text-[clamp(2.4rem,5vw,4.5rem)] font-medium leading-[0.98] tracking-[-0.02em] text-[#F4F1EA]">
              Клубная тишина <span className="italic text-[#C8A26A]">без суеты</span>
            </h2>
          </div>

          <Link
            href="/about"
            className="group inline-flex items-center gap-2 border-b border-white/20 pb-1.5 text-xs uppercase tracking-[0.18em] text-[#F4F1EA] transition-colors hover:border-[#C8A26A] hover:text-[#C8A26A]"
          >
            О пространстве
            <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </Link>
        </Reveal>

        {/* Bento Grid */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Large Lounge Card */}
          <Reveal className="lg:col-span-7">
            <div className="group relative flex min-h-[380px] flex-col justify-end overflow-hidden border border-white/[0.08] bg-[#111114] p-7 sm:min-h-[440px] sm:p-10">
              <Image
                src="/images/atmosphere-lounge.jpg"
                alt="Лаунж-зона и эспрессо-бар NOIR ATELIER"
                fill
                sizes="(max-width: 1024px) 100vw, 58vw"
                className="object-cover object-center brightness-[0.5] transition-transform duration-700 ease-out group-hover:scale-[1.04]"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#09090B]/95 via-[#09090B]/35 to-transparent" />
              <div className="relative z-10 max-w-lg">
                <span className="font-mono-tech text-[10px] uppercase tracking-[0.2em] text-[#C8A26A]">
                  Ритуал гостеприимства
                </span>
                <h3 className="mt-3 font-editorial text-3xl text-[#F4F1EA] sm:text-4xl">
                  Приходите за 15 минут до слота — свежесваренный эспрессо уже
                  ждёт вас.
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[#F4F1EA]/75">
                  Приватные кресла, мягкий архитектурный свет и никакой спешки:
                  время мастера забронировано исключительно под вас.
                </p>
              </div>
            </div>
          </Reveal>

          {/* Craft Tools Card */}
          <Reveal delay={0.08} className="lg:col-span-5">
            <div className="group relative flex min-h-[380px] flex-col justify-end overflow-hidden border border-white/[0.08] bg-[#111114] p-7 sm:min-h-[440px] sm:p-10">
              <Image
                src="/images/craft-tools.jpg"
                alt="Японские ножницы и опасная бритва мастера"
                fill
                sizes="(max-width: 1024px) 100vw, 42vw"
                className="object-cover object-center brightness-[0.55] transition-transform duration-700 ease-out group-hover:scale-[1.04]"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#09090B]/95 via-[#09090B]/30 to-transparent" />
              <div className="relative z-10">
                <span className="font-mono-tech text-[10px] uppercase tracking-[0.2em] text-[#C8A26A]">
                  Инструмент
                </span>
                <h3 className="mt-3 font-editorial text-3xl text-[#F4F1EA]">
                  Японская сталь и точная геометрия
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[#F4F1EA]/75">
                  Индивидуальная заточка ножниц, опасные бритвы и бережный уход
                  за кожей головы и бороды.
                </p>
              </div>
            </div>
          </Reveal>

          {/* Full-width Ecosystem Banner */}
          <Reveal delay={0.12} className="lg:col-span-12">
            <div className="flex flex-col justify-between gap-8 border border-white/[0.08] bg-[#111114] p-7 sm:p-10 lg:flex-row lg:items-center">
              <div className="flex items-start gap-5">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center border border-[#C8A26A]/40 bg-[#C8A26A]/10 text-[#C8A26A]">
                  <Bot className="h-5 w-5" />
                </span>
                <div className="max-w-2xl">
                  <span className="font-mono-tech text-[10px] uppercase tracking-[0.2em] text-[#C8A26A]">
                    Экосистема записи
                  </span>
                  <h3 className="mt-2 font-editorial text-2xl text-[#F4F1EA] sm:text-3xl">
                    Сайт, Telegram Mini App и ИИ-ассистент с оплатой Payme
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#9B9BA4]">
                    Напишите боту обычным текстом: «Запиши меня завтра к Тимуру
                    около 16:00». Если окно занято или у мастера выходной — он
                    предложит свободные альтернативы inline-кнопками и оформит
                    оплату через Paycom.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/booking"
                  className="bg-[#C8A26A] px-6 py-3.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#09090B] transition-colors hover:bg-[#F4F1EA]"
                >
                  Записаться на сайте
                </Link>
                <a
                  href={SHOP_INFO.telegramUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex items-center gap-1.5 border border-white/[0.14] px-6 py-3.5 text-[11px] uppercase tracking-[0.18em] text-[#F4F1EA] transition-colors hover:border-[#C8A26A] hover:text-[#C8A26A]"
                >
                  Открыть бот
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          </Reveal>
        </div>

        {/* 3 Pillars Row */}
        <div className="hairline-t mt-14 grid grid-cols-1 gap-8 pt-12 md:grid-cols-3">
          {PILLARS.map((pillar, index) => {
            const Icon = pillar.icon;
            return (
              <Reveal key={pillar.title} delay={index * 0.08}>
                <div className="space-y-3">
                  <Icon className="h-5 w-5 text-[#C8A26A]" strokeWidth={1.5} />
                  <h3 className="font-editorial text-2xl text-[#F4F1EA]">
                    {pillar.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-[#9B9BA4]">
                    {pillar.description}
                  </p>
                </div>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
