"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { SHOP_INFO } from "@/lib/mock-data";
import { getTashkentClock, type TashkentClockState } from "@/lib/format";

export function Footer() {
  const [clock, setClock] = useState<TashkentClockState | null>(null);

  useEffect(() => {
    const update = () => setClock(getTashkentClock());
    update();
    const timer = window.setInterval(update, 30000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <footer className="hairline-t relative overflow-hidden bg-[#09090B]">
      <div className="mx-auto max-w-[1440px] px-5 pb-12 pt-20 sm:px-8 lg:px-12 lg:pt-28">
        <div className="grid grid-cols-1 gap-12 pb-16 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-4">
            <p className="font-mono-tech text-[11px] uppercase tracking-[0.2em] text-[#C8A26A]">
              Ателье
            </p>
            <p className="max-w-xs text-sm leading-relaxed text-[#9B9BA4]">
              Пространство точной мужской стрижки, культуры влажного бритья и
              безупречного сервиса в центре Ташкента.
            </p>
            <p className="font-mono-tech text-xs text-[#F4F1EA]/75">
              {clock
                ? `Ташкент · ${clock.timeString} (UTC+5)`
                : "Ташкент · UTC+5"}
            </p>
          </div>

          <div className="space-y-4">
            <p className="font-mono-tech text-[11px] uppercase tracking-[0.2em] text-[#C8A26A]">
              Навигация
            </p>
            <ul className="space-y-3 text-sm text-[#9B9BA4]">
              <li>
                <Link
                  href="/services"
                  className="transition-colors hover:text-[#F4F1EA]"
                >
                  Услуги и прайс
                </Link>
              </li>
              <li>
                <Link
                  href="/barbers"
                  className="transition-colors hover:text-[#F4F1EA]"
                >
                  Мастера ателье
                </Link>
              </li>
              <li>
                <Link
                  href="/booking"
                  className="transition-colors hover:text-[#F4F1EA]"
                >
                  Онлайн-запись
                </Link>
              </li>
              <li>
                <Link
                  href="/about"
                  className="transition-colors hover:text-[#F4F1EA]"
                >
                  О нас и стандарты
                </Link>
              </li>
              <li>
                <Link
                  href="/contacts"
                  className="transition-colors hover:text-[#F4F1EA]"
                >
                  Контакты и карта
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-4">
            <p className="font-mono-tech text-[11px] uppercase tracking-[0.2em] text-[#C8A26A]">
              Контакты
            </p>
            <ul className="space-y-3 text-sm text-[#9B9BA4]">
              <li className="text-[#F4F1EA]">{SHOP_INFO.address}</li>
              <li>{SHOP_INFO.workingHours}</li>
              <li>
                <a
                  href={SHOP_INFO.phoneHref}
                  className="font-mono-tech text-[#F4F1EA] transition-colors hover:text-[#C8A26A]"
                >
                  {SHOP_INFO.phone}
                </a>
              </li>
              <li>
                <a
                  href={SHOP_INFO.telegramUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex items-center gap-1 text-[#C8A26A] transition-opacity hover:opacity-80"
                >
                  @{SHOP_INFO.telegramBotUsername}
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              </li>
            </ul>
          </div>

          <div className="space-y-4">
            <p className="font-mono-tech text-[11px] uppercase tracking-[0.2em] text-[#C8A26A]">
              Сервисы
            </p>
            <ul className="space-y-3 text-sm text-[#9B9BA4]">
              <li>
                <a
                  href={SHOP_INFO.telegramUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="transition-colors hover:text-[#F4F1EA]"
                >
                  Telegram Mini App
                </a>
              </li>
              <li>
                <a
                  href={SHOP_INFO.telegramUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="transition-colors hover:text-[#F4F1EA]"
                >
                  ИИ-запись в боте (Payme)
                </a>
              </li>
              <li>
                <Link
                  href="/login"
                  className="transition-colors hover:text-[#F4F1EA]"
                >
                  Вход для команды
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Monumental Editorial Wordmark */}
        <div className="hairline-t pt-8">
          <p className="select-none text-center font-editorial text-[clamp(3.2rem,13.5vw,13rem)] font-medium leading-[0.86] tracking-[-0.03em] text-[#F4F1EA]/[0.06]">
            NOIR ATELIER
          </p>
        </div>

        <div className="mt-8 flex flex-col items-center justify-between gap-4 text-xs text-[#9B9BA4] sm:flex-row">
          <p>© {new Date().getFullYear()} NOIR ATELIER. Все права защищены.</p>
          <p className="font-mono-tech text-[11px] uppercase tracking-[0.14em]">
            {SHOP_INFO.coordinates}
          </p>
        </div>
      </div>
    </footer>
  );
}
