"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "motion/react";
import { ChevronLeft, ChevronRight, Maximize2, X } from "lucide-react";
import type { BarberPortfolioItem } from "@/lib/mock-data";

interface BarberPortfolioGalleryProps {
  barberName: string;
  items: BarberPortfolioItem[];
}

export function BarberPortfolioGallery({
  barberName,
  items,
}: BarberPortfolioGalleryProps) {
  const sortedItems = [...items].sort((a, b) => a.sortOrder - b.sortOrder);
  const [activeIndex, setActiveIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const count = sortedItems.length;
  const currentItem = sortedItems[activeIndex] ?? sortedItems[0];

  const handlePrev = useCallback(() => {
    setActiveIndex((prev) => (prev - 1 + count) % count);
  }, [count]);

  const handleNext = useCallback(() => {
    setActiveIndex((prev) => (prev + 1) % count);
  }, [count]);

  useEffect(() => {
    if (!lightboxOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setLightboxOpen(false);
      } else if (event.key === "ArrowLeft") {
        handlePrev();
      } else if (event.key === "ArrowRight") {
        handleNext();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [lightboxOpen, handlePrev, handleNext]);

  if (!currentItem) return null;

  return (
    <>
      <div className="space-y-4">
        {/* Main Interactive Slide */}
        <div className="relative overflow-hidden border border-white/[0.08] bg-[#111114]">
          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            className="group relative block aspect-[16/10] w-full overflow-hidden bg-[#18181B] text-left focus:outline-none focus:ring-1 focus:ring-[#C8A26A]"
            aria-label={`Открыть фото в полноэкранном режиме: ${currentItem.caption}`}
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={currentItem.id}
                initial={{ opacity: 0.2, scale: 1.03 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0.2, scale: 0.99 }}
                transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                className="relative h-full w-full"
              >
                <Image
                  src={currentItem.imageUrl}
                  alt={`${barberName} — ${currentItem.caption}`}
                  fill
                  sizes="(max-width: 1024px) 100vw, 1200px"
                  className="object-cover object-center transition-transform duration-700 group-hover:scale-[1.03]"
                />
              </motion.div>
            </AnimatePresence>

            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#09090B]/80 via-transparent to-transparent" />

            <span className="absolute right-4 top-4 inline-flex items-center gap-2 border border-white/[0.14] bg-[#09090B]/75 px-3 py-1.5 font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#F4F1EA] backdrop-blur-md transition-colors group-hover:border-[#C8A26A] group-hover:text-[#C8A26A]">
              <Maximize2 className="h-3.5 w-3.5" />
              Увеличить
            </span>
          </button>

          {/* Bottom Bar: Caption + Controls */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.08] bg-[#111114] px-5 py-4 sm:px-6">
            <div className="min-w-0 flex-1">
              <span className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#C8A26A]">
                {String(activeIndex + 1).padStart(2, "0")} /{" "}
                {String(count).padStart(2, "0")}
              </span>
              <p className="mt-1 truncate text-sm text-[#F4F1EA]">
                {currentItem.caption}
              </p>
            </div>

            {count > 1 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrev}
                  className="flex h-10 w-10 items-center justify-center border border-white/[0.12] text-[#F4F1EA] transition-colors hover:border-[#C8A26A] hover:text-[#C8A26A]"
                  aria-label="Предыдущая работа"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  className="flex h-10 w-10 items-center justify-center border border-white/[0.12] text-[#F4F1EA] transition-colors hover:border-[#C8A26A] hover:text-[#C8A26A]"
                  aria-label="Следующая работа"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Thumbnails Strip */}
        {count > 1 && (
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
            {sortedItems.map((item, idx) => {
              const isActive = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  className={`relative aspect-[4/3] overflow-hidden border transition-all duration-300 ${
                    isActive
                      ? "border-[#C8A26A] opacity-100"
                      : "border-white/[0.08] opacity-55 hover:opacity-90"
                  }`}
                  aria-label={`Показать фото ${idx + 1}: ${item.caption}`}
                >
                  <Image
                    src={item.imageUrl}
                    alt={item.caption}
                    fill
                    sizes="180px"
                    className="object-cover object-center"
                  />
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Fullscreen Lightbox */}
      <AnimatePresence>
        {lightboxOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            role="dialog"
            aria-modal="true"
            aria-label={`Галерея работ — ${barberName}`}
            className="fixed inset-0 z-50 flex flex-col justify-between bg-[#09090B]/95 p-5 backdrop-blur-xl sm:p-8"
            onClick={() => setLightboxOpen(false)}
          >
            {/* Top Bar */}
            <div
              className="flex items-center justify-between gap-4"
              onClick={(event) => event.stopPropagation()}
            >
              <div>
                <p className="font-mono-tech text-[11px] uppercase tracking-[0.18em] text-[#C8A26A]">
                  {barberName}
                </p>
                <p className="mt-1 font-mono-tech text-xs text-[#9B9BA4]">
                  {String(activeIndex + 1).padStart(2, "0")} /{" "}
                  {String(count).padStart(2, "0")}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setLightboxOpen(false)}
                className="flex h-11 w-11 items-center justify-center border border-white/[0.14] text-[#F4F1EA] transition-colors hover:border-[#C8A26A] hover:text-[#C8A26A]"
                aria-label="Закрыть просмотр"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Center Image */}
            <div
              className="relative mx-auto my-6 flex h-full max-h-[72vh] w-full max-w-6xl items-center justify-center"
              onClick={(event) => event.stopPropagation()}
            >
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentItem.id}
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  transition={{ duration: 0.25 }}
                  className="relative h-full w-full"
                >
                  <Image
                    src={currentItem.imageUrl}
                    alt={`${barberName} — ${currentItem.caption}`}
                    fill
                    sizes="100vw"
                    className="object-contain"
                    priority
                  />
                </motion.div>
              </AnimatePresence>

              {count > 1 && (
                <>
                  <button
                    type="button"
                    onClick={handlePrev}
                    className="absolute left-2 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center border border-white/[0.14] bg-[#09090B]/75 text-[#F4F1EA] backdrop-blur-md transition-colors hover:border-[#C8A26A] hover:text-[#C8A26A] sm:left-4"
                    aria-label="Предыдущее фото"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNext}
                    className="absolute right-2 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center border border-white/[0.14] bg-[#09090B]/75 text-[#F4F1EA] backdrop-blur-md transition-colors hover:border-[#C8A26A] hover:text-[#C8A26A] sm:right-4"
                    aria-label="Следующее фото"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}
            </div>

            {/* Bottom Caption */}
            <p
              className="mx-auto max-w-2xl text-center text-sm text-[#F4F1EA]/85"
              onClick={(event) => event.stopPropagation()}
            >
              {currentItem.caption}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
