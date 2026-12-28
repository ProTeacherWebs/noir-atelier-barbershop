import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowUpRight,
  Clock,
  Cpu,
  Scissors,
  Send,
  ShieldCheck,
} from "lucide-react";
import { LANDING_STATS, SHOP_INFO } from "@/lib/mock-data";
import { Reveal } from "@/components/ui/Reveal";

export const metadata: Metadata = {
  title: "О нас — NOIR ATELIER",
  description:
    "История, философия, стандарты стерильности и команда премиального барбершопа NOIR ATELIER в центре Ташкента.",
};

const STANDARDS = [
  {
    icon: ShieldCheck,
    title: "Стерильность медицинского класса",
    description:
      "Четырёхступенчатая дезинфекция инструмента в сухожаре, крафт-пакеты и одноразовые лезвия для каждого визита без исключений.",
  },
  {
    icon: Clock,
    title: "Точность геометрии без спешки",
    description:
      "На каждую стрижку закладывается от 50 до 70 минут. Мастер не торопится и не принимает следующего гостя внахлёст.",
  },
  {
    icon: Scissors,
    title: "Японская сталь и уход",
    description:
      "Инструменты ручной заточки, горячие полотенца с эфирными маслами и мужская косметика без спирта и тяжёлых отдушек.",
  },
  {
    icon: Cpu,
    title: "Цифровая точность и ноль накладок",
    description:
      "Единый календарь для сайта, Telegram Mini App и ИИ-ассистента с защитой от двойного бронирования и оплатой через Payme.",
  },
];

const VISIT_STEPS = [
  {
    num: "01",
    title: "Диагностика",
    description:
      "Обсуждаем образ, форму головы, направление роста волос и сколько времени вы готовы тратить на укладку утром.",
  },
  {
    num: "02",
    title: "Стрижка и форма",
    description:
      "Построение силуэта ножницами и машинкой с выверенной симметрией, чистыми переходами и контролем каждой линии.",
  },
  {
    num: "03",
    title: "Горячее полотенце",
    description:
      "Распаривание, мытьё головы с массажем кожи, охлаждающий компресс и аккуратная окантовка опасным лезвием.",
  },
  {
    num: "04",
    title: "Финиш и карта клиента",
    description:
      "Подбор лёгкого стайлинга, рекомендации для дома и сохранение параметров вашей стрижки в личной карте мастера.",
  },
];

export default function AboutPage() {
  return (
    <div className="bg-[#09090B] pb-24 pt-28 sm:pt-32 lg:pb-32 lg:pt-36">
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
        {/* Editorial Hero */}
        <section className="pb-14 lg:pb-20">
          <p className="font-mono-tech text-[11px] uppercase tracking-[0.2em] text-[#C8A26A]">
            01 / О пространстве
          </p>
          <div className="mt-4 grid grid-cols-1 items-end gap-8 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <h1 className="font-editorial text-[clamp(2.9rem,6vw,5.6rem)] font-medium leading-[0.94] tracking-[-0.025em] text-[#F4F1EA]">
                Философия <span className="italic text-[#C8A26A]">мужской</span>{" "}
                архитектуры
              </h1>
            </div>
            <p className="text-sm leading-relaxed text-[#9B9BA4] sm:text-base lg:col-span-4">
              NOIR ATELIER создан как альтернатива шумным потоковым
              барбершопам. Это тихое место в центре Ташкента, где форма, сервис
              и время клиента имеют равную ценность.
            </p>
          </div>
        </section>

        {/* Visual Editorial Split */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="relative aspect-[16/10] overflow-hidden border border-white/[0.08] bg-[#111114] lg:col-span-7 lg:aspect-auto lg:min-h-[480px]">
            <Image
              src="/images/hero-atelier.jpg"
              alt="Интерьер основного зала NOIR ATELIER"
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 58vw"
              className="object-cover object-center"
            />
          </div>
          <div className="flex flex-col justify-between gap-6 lg:col-span-5">
            <div className="relative aspect-[16/10] overflow-hidden border border-white/[0.08] bg-[#111114]">
              <Image
                src="/images/atmosphere-lounge.jpg"
                alt="Лаунж-зона и эспрессо-бар NOIR ATELIER"
                fill
                sizes="(max-width: 1024px) 100vw, 42vw"
                className="object-cover object-center"
              />
            </div>
            <div className="flex-1 border border-white/[0.08] bg-[#111114] p-7">
              <p className="font-mono-tech text-[10px] uppercase tracking-[0.2em] text-[#C8A26A]">
                История
              </p>
              <p className="mt-3 text-sm leading-relaxed text-[#F4F1EA]/85">
                Мы объединили ремесленную школу классической мужской стрижки и
                современную цифровую точность: никаких очередей, потерянных
                записей или случайных мастеров. За каждым креслом закреплена
                персональная история ваших визитов.
              </p>
            </div>
          </div>
        </section>

        {/* Stats Rail */}
        <section className="hairline-t hairline-b mt-14 grid grid-cols-2 gap-8 py-9 lg:grid-cols-4">
          {LANDING_STATS.map((stat) => (
            <div key={stat.label}>
              <p className="font-editorial text-4xl text-[#F4F1EA] sm:text-5xl">
                {stat.value}
              </p>
              <p className="mt-2 font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#9B9BA4]">
                {stat.label}
              </p>
            </div>
          ))}
        </section>

        {/* 4 Standards */}
        <section className="mt-20 lg:mt-24">
          <Reveal>
            <p className="font-mono-tech text-[11px] uppercase tracking-[0.2em] text-[#C8A26A]">
              02 / Стандарты
            </p>
            <h2 className="mb-10 mt-3 font-editorial text-[clamp(2.3rem,4.8vw,4.2rem)] font-medium leading-[0.98] text-[#F4F1EA]">
              На чём держится наш сервис
            </h2>
          </Reveal>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {STANDARDS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <Reveal key={item.title} delay={idx * 0.06}>
                  <div className="h-full border border-white/[0.08] bg-[#111114] p-7 sm:p-9">
                    <Icon
                      className="h-5 w-5 text-[#C8A26A]"
                      strokeWidth={1.5}
                    />
                    <h3 className="mt-5 font-editorial text-3xl text-[#F4F1EA]">
                      {item.title}
                    </h3>
                    <p className="mt-3 text-sm leading-relaxed text-[#9B9BA4]">
                      {item.description}
                    </p>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </section>

        {/* 4-Step Visit Ritual */}
        <section className="hairline-t mt-20 pt-16 lg:mt-24">
          <Reveal>
            <p className="font-mono-tech text-[11px] uppercase tracking-[0.2em] text-[#C8A26A]">
              03 / Ритуал визита
            </p>
            <h2 className="mb-10 mt-3 font-editorial text-[clamp(2.3rem,4.8vw,4.2rem)] font-medium leading-[0.98] text-[#F4F1EA]">
              Как проходит ваш час в кресле
            </h2>
          </Reveal>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {VISIT_STEPS.map((item, idx) => (
              <Reveal key={item.num} delay={idx * 0.06}>
                <div className="hairline-t h-full pt-6">
                  <span className="font-mono-tech text-xs text-[#C8A26A]">
                    {item.num}
                  </span>
                  <h3 className="mt-3 font-editorial text-2xl text-[#F4F1EA]">
                    {item.title}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-[#9B9BA4]">
                    {item.description}
                  </p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* Team & CTA Banner */}
        <Reveal className="mt-20 lg:mt-24">
          <div className="flex flex-col justify-between gap-8 border border-white/[0.08] bg-[#111114] p-7 sm:p-10 lg:flex-row lg:items-center">
            <div className="max-w-xl">
              <span className="font-mono-tech text-[10px] uppercase tracking-[0.2em] text-[#C8A26A]">
                Знакомство с ателье
              </span>
              <h2 className="mt-2 font-editorial text-3xl text-[#F4F1EA] sm:text-4xl">
                Познакомьтесь с мастерами или забронируйте первый визит
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#9B9BA4]">
                {SHOP_INFO.city}, {SHOP_INFO.address} · {SHOP_INFO.workingHours}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/barbers"
                className="border border-white/[0.14] px-6 py-3.5 text-[11px] uppercase tracking-[0.18em] text-[#F4F1EA] transition-colors hover:border-[#C8A26A] hover:text-[#C8A26A]"
              >
                Наши мастера
              </Link>
              <Link
                href="/booking"
                className="inline-flex items-center gap-2 bg-[#C8A26A] px-6 py-3.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#09090B] transition-colors hover:bg-[#F4F1EA]"
              >
                Записаться
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
              <a
                href={SHOP_INFO.telegramUrl}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex items-center gap-2 border border-white/[0.14] px-5 py-3.5 text-[11px] uppercase tracking-[0.18em] text-[#F4F1EA] transition-colors hover:border-[#C8A26A] hover:text-[#C8A26A]"
              >
                <Send className="h-3.5 w-3.5 text-[#C8A26A]" />
                Бот
              </a>
            </div>
          </div>
        </Reveal>
      </div>
    </div>
  );
}
