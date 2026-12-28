"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { motion } from "motion/react";
import { ArrowUpRight, Send } from "lucide-react";
import {
  BARBERS,
  LANDING_STATS,
  SHOP_INFO,
  type BarberItem,
} from "@/lib/mock-data";
import { MagneticButton } from "@/components/ui/MagneticButton";

gsap.registerPlugin(ScrollTrigger);

interface HeroSectionProps {
  featuredBarber?: BarberItem;
  stats?: Array<{ label: string; value: string }>;
}

export function HeroSection({
  featuredBarber = BARBERS[0],
  stats = LANDING_STATS,
}: HeroSectionProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const imageWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (prefersReduced || !imageWrapRef.current || !sectionRef.current) {
      return;
    }

    const ctx = gsap.context(() => {
      gsap.fromTo(
        imageWrapRef.current,
        { y: -24, scale: 1.06 },
        {
          y: 42,
          scale: 1.12,
          ease: "none",
          scrollTrigger: {
            trigger: sectionRef.current,
            start: "top top",
            end: "bottom top",
            scrub: true,
          },
        }
      );
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      className="relative flex min-h-[100svh] flex-col justify-between overflow-hidden bg-[#09090B] pt-24"
    >
      {/* Subtle ambient glow */}
      <div
        className="pointer-events-none absolute -top-40 left-1/4 h-[520px] w-[520px] rounded-full bg-[#C8A26A]/[0.06] blur-[140px]"
        aria-hidden="true"
      />

      <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col justify-center px-5 pb-12 pt-6 sm:px-8 lg:px-12 lg:pb-16">
        {/* Top Meta Rail */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="hairline-b mb-8 flex flex-wrap items-center justify-between gap-4 pb-4 lg:mb-10"
        >
          <span className="font-mono-tech text-[11px] uppercase tracking-[0.2em] text-[#C8A26A]">
            01 / Ателье мужского стиля
          </span>
          <div className="flex flex-wrap items-center gap-6 font-mono-tech text-[11px] uppercase tracking-[0.16em] text-[#9B9BA4]">
            <span>{SHOP_INFO.address}</span>
            <span className="hidden sm:inline">{SHOP_INFO.coordinates}</span>
          </div>
        </motion.div>

        {/* Main Asymmetric 12-Col Composition */}
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Editorial Typography */}
          <div className="lg:col-span-7">
            <motion.h1
              initial={{ opacity: 0, y: 28 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.9,
                delay: 0.08,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="font-editorial text-[clamp(3.3rem,7.2vw,6.8rem)] font-medium leading-[0.92] tracking-[-0.025em] text-[#F4F1EA]"
            >
              Архитектура
              <br />
              <span className="italic text-[#C8A26A]">тишины</span> и точной
              <br />
              мужской формы.
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.85,
                delay: 0.22,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="mt-7 max-w-xl text-base leading-relaxed text-[#9B9BA4] sm:text-lg"
            >
              Закрытая атмосфера в центре Ташкента, работа по геометрии лица и
              гарантия свободного кресла без ожидания. Запишитесь на сайте, в
              Telegram Mini App или через ИИ-ассистента.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.8,
                delay: 0.34,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="mt-9 flex flex-wrap items-center gap-4"
            >
              <MagneticButton
                href="/booking"
                className="inline-flex items-center gap-2.5 bg-[#C8A26A] px-8 py-4 text-xs font-semibold uppercase tracking-[0.2em] text-[#09090B] transition-colors duration-300 hover:bg-[#F4F1EA]"
              >
                Записаться онлайн
                <ArrowUpRight className="h-4 w-4" />
              </MagneticButton>

              <MagneticButton
                href={SHOP_INFO.telegramUrl}
                external
                className="inline-flex items-center gap-2.5 border border-white/[0.16] bg-[#111114]/60 px-7 py-4 text-xs font-medium uppercase tracking-[0.18em] text-[#F4F1EA] transition-colors duration-300 hover:border-[#C8A26A] hover:text-[#C8A26A]"
              >
                <Send className="h-3.5 w-3.5" />
                Telegram-бот
              </MagneticButton>
            </motion.div>
          </div>

          {/* Right Architectural Frame */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{
              duration: 1.0,
              delay: 0.16,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="relative lg:col-span-5"
          >
            <div className="relative aspect-[4/5] w-full overflow-hidden border border-white/[0.1] bg-[#111114]">
              <div ref={imageWrapRef} className="relative h-full w-full">
                <Image
                  src="/images/hero-atelier.jpg"
                  alt="Интерьер премиального барбершопа NOIR ATELIER в Ташкенте"
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 42vw"
                  className="object-cover object-center brightness-[0.82] contrast-[1.08]"
                />
              </div>

              {/* Subtle bottom vignette */}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#09090B]/90 via-transparent to-[#09090B]/20" />

              {/* Floating Next Slot Card */}
              <Link
                href={`/booking?barber=${featuredBarber.slug}`}
                className="group absolute inset-x-4 bottom-4 flex items-center justify-between gap-4 border border-white/[0.12] bg-[#09090B]/80 p-4 backdrop-blur-xl transition-colors duration-300 hover:border-[#C8A26A]/70 sm:inset-x-5 sm:bottom-5 sm:p-5"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#C8A26A] shadow-[0_0_8px_rgba(200,162,106,0.9)]" />
                    <span className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#C8A26A]">
                      Ближайшее окно
                    </span>
                  </div>
                  <p className="mt-1.5 truncate font-editorial text-2xl text-[#F4F1EA]">
                    {featuredBarber.nextSlotLabel}
                  </p>
                  <p className="truncate text-xs text-[#9B9BA4]">
                    {featuredBarber.name} · {featuredBarber.grade}
                  </p>
                </div>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center border border-white/[0.14] text-[#F4F1EA] transition-all duration-300 group-hover:border-[#C8A26A] group-hover:bg-[#C8A26A] group-hover:text-[#09090B]">
                  <ArrowUpRight className="h-4 w-4" />
                </span>
              </Link>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Bottom Metrics Hairline Rail */}
      <div className="hairline-t bg-[#09090B]/90">
        <div className="mx-auto grid max-w-[1440px] grid-cols-2 divide-y divide-white/[0.08] px-5 sm:px-8 md:grid-cols-4 md:divide-x md:divide-y-0 lg:px-12">
          {stats.map((stat, index) => (
            <div
              key={stat.label}
              className={`flex flex-col py-6 ${
                index === 0 ? "md:pr-8" : "md:px-8"
              }`}
            >
              <span className="font-editorial text-3xl text-[#F4F1EA] sm:text-4xl">
                {stat.value}
              </span>
              <span className="mt-1 font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#9B9BA4]">
                {stat.label}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
