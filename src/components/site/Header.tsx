"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { SHOP_INFO } from "@/lib/mock-data";
import { getTashkentClock, type TashkentClockState } from "@/lib/format";

const NAV_LINKS = [
  { href: "/services", label: "Услуги" },
  { href: "/barbers", label: "Мастера" },
  { href: "/about", label: "О нас" },
  { href: "/contacts", label: "Контакты" },
];

export function Header() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [clock, setClock] = useState<TashkentClockState | null>(null);

  useEffect(() => {
    const updateClock = () => setClock(getTashkentClock());
    updateClock();
    const timer = window.setInterval(updateClock, 30000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [menuOpen]);

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-50 transition-all duration-500 ${
          scrolled
            ? "border-b border-white/[0.08] bg-[#09090B]/85 backdrop-blur-xl"
            : "border-b border-transparent bg-gradient-to-b from-[#09090B]/80 to-transparent"
        }`}
      >
        <div className="mx-auto flex h-20 max-w-[1440px] items-center justify-between px-5 sm:px-8 lg:px-12">
          {/* Brand */}
          <Link
            href="/"
            className="group flex items-center gap-3 focus:outline-none"
          >
            <span className="flex h-8 w-8 items-center justify-center border border-[#C8A26A]/45 font-editorial text-lg font-medium text-[#C8A26A] transition-colors duration-300 group-hover:bg-[#C8A26A] group-hover:text-[#09090B]">
              N
            </span>
            <span className="flex flex-col leading-none">
              <span className="text-sm font-semibold tracking-[0.28em] text-[#F4F1EA]">
                NOIR ATELIER
              </span>
              <span className="mt-1 font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#9B9BA4]">
                Tashkent
              </span>
            </span>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden items-center gap-8 lg:flex">
            {NAV_LINKS.map((link) => {
              const active =
                pathname === link.href || pathname.startsWith(`${link.href}/`);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`relative text-xs uppercase tracking-[0.18em] transition-colors duration-300 ${
                    active
                      ? "text-[#C8A26A]"
                      : "text-[#F4F1EA]/75 hover:text-[#F4F1EA]"
                  }`}
                >
                  {link.label}
                  {active && (
                    <span className="absolute -bottom-1.5 left-0 h-px w-full bg-[#C8A26A]" />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Right Action & Live Status */}
          <div className="flex items-center gap-4">
            {clock && (
              <div className="hidden items-center gap-2.5 rounded-full border border-white/[0.08] bg-[#111114]/70 px-3.5 py-1.5 xl:flex">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    clock.isOpen
                      ? "bg-[#C8A26A] shadow-[0_0_8px_rgba(200,162,106,0.9)]"
                      : "bg-[#9B9BA4]"
                  }`}
                />
                <span className="font-mono-tech text-[11px] tracking-[0.06em] text-[#F4F1EA]/85">
                  {clock.statusLabel} · {clock.timeString}
                </span>
              </div>
            )}

            <Link
              href="/booking"
              className="hidden items-center gap-1.5 border border-[#C8A26A] bg-[#C8A26A] px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#09090B] transition-colors duration-300 hover:bg-transparent hover:text-[#C8A26A] sm:inline-flex"
            >
              Записаться
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>

            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              className="flex h-10 w-10 items-center justify-center border border-white/[0.12] text-[#F4F1EA] transition-colors hover:border-[#C8A26A] hover:text-[#C8A26A] lg:hidden"
              aria-label={menuOpen ? "Закрыть меню" : "Открыть меню"}
              aria-expanded={menuOpen}
            >
              {menuOpen ? (
                <X className="h-4 w-4" />
              ) : (
                <Menu className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Fullscreen Drawer */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-0 z-40 flex flex-col justify-between bg-[#09090B] px-6 pb-10 pt-28 lg:hidden"
          >
            <nav className="flex flex-col">
              {NAV_LINKS.map((link, index) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMenuOpen(false)}
                  className="hairline-b flex items-baseline justify-between py-5"
                >
                  <span className="font-editorial text-4xl text-[#F4F1EA]">
                    {link.label}
                  </span>
                  <span className="font-mono-tech text-xs text-[#C8A26A]">
                    0{index + 1}
                  </span>
                </Link>
              ))}
              <Link
                href="/booking"
                onClick={() => setMenuOpen(false)}
                className="mt-8 flex items-center justify-center gap-2 bg-[#C8A26A] py-4 text-xs font-semibold uppercase tracking-[0.2em] text-[#09090B]"
              >
                Записаться онлайн
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </nav>

            <div className="space-y-3 border-t border-white/[0.08] pt-6 text-sm text-[#9B9BA4]">
              <p className="text-[#F4F1EA]">{SHOP_INFO.address}</p>
              <p className="font-mono-tech text-xs">{SHOP_INFO.workingHours}</p>
              <div className="flex items-center justify-between pt-2">
                <a
                  href={SHOP_INFO.phoneHref}
                  className="font-mono-tech text-xs text-[#F4F1EA]"
                >
                  {SHOP_INFO.phone}
                </a>
                <a
                  href={SHOP_INFO.telegramUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="text-xs uppercase tracking-[0.16em] text-[#C8A26A]"
                >
                  Telegram-бот
                </a>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
