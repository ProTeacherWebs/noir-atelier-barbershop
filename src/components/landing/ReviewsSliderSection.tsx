"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, ArrowRight, Star } from "lucide-react";
import { REVIEWS, SHOP_INFO, type ReviewItem } from "@/lib/mock-data";
import { Reveal } from "@/components/ui/Reveal";

interface ReviewsSliderSectionProps {
  reviews?: ReviewItem[];
  averageRating?: number;
}

export function ReviewsSliderSection({
  reviews = REVIEWS,
  averageRating = SHOP_INFO.rating,
}: ReviewsSliderSectionProps) {
  const [current, setCurrent] = useState(0);
  const safeIndex = reviews.length > 0 ? current % reviews.length : 0;
  const review = reviews[safeIndex];
  const progress = reviews.length > 0 ? ((safeIndex + 1) / reviews.length) * 100 : 0;

  const handlePrev = () => {
    setCurrent((prev) => (prev === 0 ? reviews.length - 1 : prev - 1));
  };

  const handleNext = () => {
    setCurrent((prev) => (prev === reviews.length - 1 ? 0 : prev + 1));
  };

  if (!review) return null;

  return (
    <section className="hairline-t relative bg-[#09090B] py-24 lg:py-32">
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
        <Reveal className="mb-14 flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="font-mono-tech text-[11px] uppercase tracking-[0.2em] text-[#C8A26A]">
              05 / Отзывы
            </p>
            <h2 className="mt-3 font-editorial text-[clamp(2.4rem,5vw,4.5rem)] font-medium leading-[0.98] tracking-[-0.02em] text-[#F4F1EA]">
              Слово клиентов
            </h2>
          </div>

          <div className="flex items-center gap-4 border border-white/[0.08] bg-[#111114] px-5 py-3">
            <div className="flex items-center gap-1 text-[#C8A26A]">
              {Array.from({ length: 5 }).map((_, idx) => (
                <Star key={idx} className="h-3.5 w-3.5 fill-[#C8A26A]" />
              ))}
            </div>
            <span className="font-mono-tech text-sm text-[#F4F1EA]">
              {averageRating.toFixed(2)} / 5.0
            </span>
          </div>
        </Reveal>

        <div className="border border-white/[0.08] bg-[#111114] p-7 sm:p-12 lg:p-16">
          <div className="min-h-[240px] sm:min-h-[220px]">
            <AnimatePresence mode="wait">
              <motion.div
                key={review.id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -16 }}
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              >
                <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-1 text-[#C8A26A]">
                    {Array.from({ length: review.rating }).map((_, idx) => (
                      <Star key={idx} className="h-4 w-4 fill-[#C8A26A]" />
                    ))}
                  </div>
                  <span className="font-mono-tech text-[11px] uppercase tracking-[0.16em] text-[#9B9BA4]">
                    {review.dateLabel}
                  </span>
                </div>

                <blockquote className="max-w-4xl font-editorial text-[clamp(1.65rem,3.2vw,2.75rem)] leading-[1.2] text-[#F4F1EA]">
                  «{review.comment}»
                </blockquote>

                <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
                  <span className="font-medium text-[#F4F1EA]">
                    {review.clientName}
                  </span>
                  <span className="text-[#9B9BA4]">·</span>
                  <span className="text-[#9B9BA4]">{review.serviceName}</span>
                  <span className="text-[#9B9BA4]">·</span>
                  <Link
                    href={`/barbers/${review.barberSlug}`}
                    className="text-[#C8A26A] transition-opacity hover:opacity-80"
                  >
                    Мастер: {review.barberName}
                  </Link>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Controls + Progress */}
          <div className="hairline-t mt-10 flex flex-col justify-between gap-6 pt-8 sm:flex-row sm:items-center">
            <div className="flex flex-1 items-center gap-4">
              <span className="font-mono-tech text-xs text-[#C8A26A]">
                {String(safeIndex + 1).padStart(2, "0")} /{" "}
                {String(reviews.length).padStart(2, "0")}
              </span>
              <div className="relative h-px max-w-xs flex-1 bg-white/[0.12]">
                <motion.div
                  className="absolute inset-y-0 left-0 bg-[#C8A26A]"
                  animate={{ width: `${progress}%` }}
                  transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                />
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handlePrev}
                className="flex h-11 w-11 items-center justify-center border border-white/[0.14] text-[#F4F1EA] transition-colors hover:border-[#C8A26A] hover:text-[#C8A26A]"
                aria-label="Предыдущий отзыв"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                className="flex h-11 w-11 items-center justify-center border border-white/[0.14] text-[#F4F1EA] transition-colors hover:border-[#C8A26A] hover:text-[#C8A26A]"
                aria-label="Следующий отзыв"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
