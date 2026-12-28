import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight, Clock, Quote, Star } from "lucide-react";
import { getBarberServiceTerms } from "@/lib/mock-data";
import { formatDuration, formatUzs } from "@/lib/format";
import { getPublicBarberBySlug } from "@/lib/public-data";
import { MagneticButton } from "@/components/ui/MagneticButton";
import { Reveal } from "@/components/ui/Reveal";
import { BarberPortfolioGallery } from "@/components/barbers/BarberPortfolioGallery";
import { BarberSlotsWidget } from "@/components/barbers/BarberSlotsWidget";

export const dynamic = "force-dynamic";

interface BarberPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: BarberPageProps): Promise<Metadata> {
  const { slug } = await params;
  const data = await getPublicBarberBySlug(slug);
  if (!data) {
    return {
      title: "Мастер не найден — NOIR ATELIER",
    };
  }
  return {
    title: `${data.barber.name} (${data.barber.grade}) — NOIR ATELIER`,
    description: data.barber.bio,
  };
}

export default async function BarberDetailPage({ params }: BarberPageProps) {
  const { slug } = await params;
  const data = await getPublicBarberBySlug(slug);

  if (!data) {
    notFound();
  }

  const { barber, barberServices, reviews, otherBarbers } = data;

  return (
    <div className="bg-[#09090B] pb-24 pt-28 sm:pt-32 lg:pb-32 lg:pt-36">
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
        {/* Back Breadcrumb */}
        <Link
          href="/barbers"
          className="inline-flex items-center gap-2 font-mono-tech text-[11px] uppercase tracking-[0.16em] text-[#9B9BA4] transition-colors hover:text-[#C8A26A]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Все мастера
        </Link>

        {/* Hero Section */}
        <section className="mt-8 grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-14">
          {/* Portrait */}
          <div className="lg:col-span-5">
            <div className="relative aspect-[3/4] w-full overflow-hidden border border-white/[0.08] bg-[#111114]">
              <Image
                src={barber.avatarUrl}
                alt={`${barber.name} — ${barber.grade} NOIR ATELIER`}
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 42vw"
                className="object-cover object-top"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#09090B]/80 via-transparent to-transparent" />

              <div className="absolute bottom-5 left-5 right-5 flex items-center justify-between border border-white/[0.12] bg-[#09090B]/80 px-4 py-3 backdrop-blur-md">
                <span className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#9B9BA4]">
                  Ближайшее окно
                </span>
                <span className="font-mono-tech text-xs text-[#C8A26A]">
                  {barber.nextSlotLabel}
                </span>
              </div>
            </div>
          </div>

          {/* Info */}
          <div className="lg:col-span-7 lg:pt-4">
            <div className="flex flex-wrap items-center gap-4">
              <span className="border border-[#C8A26A]/45 bg-[#C8A26A]/10 px-3 py-1 font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#C8A26A]">
                {barber.grade}
              </span>
              <span className="font-mono-tech text-[11px] uppercase tracking-[0.14em] text-[#9B9BA4]">
                Стаж {barber.experienceYears} лет
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono-tech text-xs text-[#F4F1EA]">
                <Star className="h-3.5 w-3.5 fill-[#C8A26A] text-[#C8A26A]" />
                {barber.rating.toFixed(2)}
                <span className="text-[#9B9BA4]">
                  ({barber.reviewsCount} отзывов)
                </span>
              </span>
            </div>

            <h1 className="mt-5 font-editorial text-[clamp(2.9rem,6vw,5.4rem)] font-medium leading-[0.94] tracking-[-0.025em] text-[#F4F1EA]">
              {barber.name}
            </h1>

            <div className="mt-6 flex flex-wrap gap-2">
              {barber.specialties.map((tag) => (
                <span
                  key={tag}
                  className="border border-white/[0.1] bg-[#111114] px-3 py-1.5 text-xs text-[#F4F1EA]/85"
                >
                  {tag}
                </span>
              ))}
            </div>

            <p className="mt-7 max-w-2xl text-base leading-relaxed text-[#9B9BA4] sm:text-lg">
              {barber.bio}
            </p>

            {/* Approach Quote Block */}
            <div className="mt-8 border-l-2 border-[#C8A26A] bg-[#111114] p-6 sm:p-7">
              <div className="flex items-center gap-2 font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#C8A26A]">
                <Quote className="h-3.5 w-3.5" />
                Подход к работе
              </div>
              <p className="mt-3 font-editorial text-2xl italic leading-snug text-[#F4F1EA]">
                «{barber.approach}»
              </p>
            </div>

            <div className="mt-9 flex flex-wrap items-center gap-4">
              <MagneticButton
                href={`/booking?barber=${barber.slug}`}
                className="inline-flex items-center gap-2 bg-[#C8A26A] px-7 py-4 text-xs font-semibold uppercase tracking-[0.18em] text-[#09090B] transition-colors hover:bg-[#F4F1EA]"
              >
                Записаться к мастеру
                <ArrowUpRight className="h-4 w-4" />
              </MagneticButton>
              <a
                href="#slots"
                className="inline-flex items-center gap-2 border border-white/[0.14] px-7 py-4 text-xs uppercase tracking-[0.18em] text-[#F4F1EA] transition-colors hover:border-[#C8A26A] hover:text-[#C8A26A]"
              >
                Выбрать время
              </a>
            </div>
          </div>
        </section>

        {/* Upcoming Free Slots */}
        <section id="slots" className="hairline-t mt-20 scroll-mt-28 pt-16">
          <Reveal>
            <p className="font-mono-tech text-[11px] uppercase tracking-[0.2em] text-[#C8A26A]">
              01 / Ближайшие слоты
            </p>
            <h2 className="mb-8 mt-3 font-editorial text-[clamp(2.2rem,4.5vw,3.8rem)] font-medium leading-[0.98] text-[#F4F1EA]">
              Свободное время у мастера
            </h2>
            <BarberSlotsWidget
              barber={barber}
              defaultServiceId={barberServices[0]?.id}
            />
          </Reveal>
        </section>

        {/* Portfolio Gallery + Lightbox */}
        <section className="hairline-t mt-20 pt-16">
          <Reveal>
            <p className="font-mono-tech text-[11px] uppercase tracking-[0.2em] text-[#C8A26A]">
              02 / Портфолио
            </p>
            <h2 className="mb-8 mt-3 font-editorial text-[clamp(2.2rem,4.5vw,3.8rem)] font-medium leading-[0.98] text-[#F4F1EA]">
              Работы и атмосфера
            </h2>
            <BarberPortfolioGallery
              barberName={barber.name}
              items={barber.portfolio}
            />
          </Reveal>
        </section>

        {/* Barber Services & Pricing */}
        <section className="hairline-t mt-20 pt-16">
          <Reveal>
            <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="font-mono-tech text-[11px] uppercase tracking-[0.2em] text-[#C8A26A]">
                  03 / Прайс мастера
                </p>
                <h2 className="mt-3 font-editorial text-[clamp(2.2rem,4.5vw,3.8rem)] font-medium leading-[0.98] text-[#F4F1EA]">
                  Услуги {barber.name.split(" ")[0]}а
                </h2>
              </div>
              <Link
                href="/services"
                className="inline-flex items-center gap-1.5 border-b border-white/20 pb-1 text-xs uppercase tracking-[0.16em] text-[#F4F1EA] transition-colors hover:border-[#C8A26A] hover:text-[#C8A26A]"
              >
                Полный прайс
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="hairline-t">
              {barberServices.map((service) => {
                const terms = getBarberServiceTerms(barber, service);
                return (
                  <div
                    key={service.id}
                    className="hairline-b flex flex-col justify-between gap-5 py-6 transition-colors hover:bg-[#111114]/60 sm:flex-row sm:items-center sm:px-4"
                  >
                    <div className="max-w-xl">
                      <div className="flex flex-wrap items-center gap-3">
                        <h3 className="font-editorial text-2xl text-[#F4F1EA] sm:text-3xl">
                          {service.name}
                        </h3>
                        {terms.isCustomPrice && (
                          <span className="border border-[#C8A26A]/40 bg-[#C8A26A]/10 px-2 py-0.5 font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[#C8A26A]">
                            {barber.grade}
                          </span>
                        )}
                      </div>
                      <p className="mt-2 flex items-center gap-2 font-mono-tech text-[11px] uppercase tracking-[0.12em] text-[#9B9BA4]">
                        <Clock className="h-3 w-3 text-[#C8A26A]" />
                        {formatDuration(terms.durationMin)}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-6 sm:justify-end">
                      <span className="font-mono-tech text-lg text-[#F4F1EA] sm:text-xl">
                        {formatUzs(terms.priceUzs)}
                      </span>
                      <Link
                        href={`/booking?barber=${barber.slug}&service=${service.slug}`}
                        className="inline-flex items-center gap-1.5 border border-[#C8A26A] bg-[#C8A26A] px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#09090B] transition-colors hover:bg-transparent hover:text-[#C8A26A]"
                      >
                        Записаться
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </Reveal>
        </section>

        {/* Barber Reviews */}
        <section className="hairline-t mt-20 pt-16">
          <Reveal>
            <p className="font-mono-tech text-[11px] uppercase tracking-[0.2em] text-[#C8A26A]">
              04 / Отзывы гостей
            </p>
            <h2 className="mb-8 mt-3 font-editorial text-[clamp(2.2rem,4.5vw,3.8rem)] font-medium leading-[0.98] text-[#F4F1EA]">
              Что говорят клиенты
            </h2>

            {reviews.length === 0 ? (
              <p className="border border-white/[0.08] bg-[#111114] p-7 text-sm text-[#9B9BA4]">
                Отзывы для этого мастера скоро появятся.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                {reviews.map((review) => (
                  <article
                    key={review.id}
                    className="flex flex-col justify-between border border-white/[0.08] bg-[#111114] p-7"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-4">
                        <div className="flex items-center gap-1">
                          {Array.from({ length: 5 }).map((_, idx) => (
                            <Star
                              key={idx}
                              className={`h-3.5 w-3.5 ${
                                idx < review.rating
                                  ? "fill-[#C8A26A] text-[#C8A26A]"
                                  : "text-[#9B9BA4]/30"
                              }`}
                            />
                          ))}
                        </div>
                        <span className="font-mono-tech text-[11px] text-[#9B9BA4]">
                          {review.dateLabel}
                        </span>
                      </div>

                      <p className="mt-5 font-editorial text-2xl leading-snug text-[#F4F1EA]">
                        «{review.comment}»
                      </p>

                      {review.adminReply && (
                        <div className="mt-4 border-l border-[#C8A26A]/60 pl-3.5 text-xs leading-relaxed text-[#9B9BA4]">
                          <span className="block font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[#C8A26A]">
                            Ответ ателье
                          </span>
                          {review.adminReply}
                        </div>
                      )}
                    </div>

                    <div className="hairline-t mt-6 flex items-center justify-between gap-2 pt-4 text-xs">
                      <span className="font-medium text-[#F4F1EA]">
                        {review.clientName}
                      </span>
                      <span className="font-mono-tech text-[11px] text-[#9B9BA4]">
                        {review.serviceName}
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </Reveal>
        </section>

        {/* Other Barbers */}
        <section className="hairline-t mt-20 pt-16">
          <p className="font-mono-tech text-[11px] uppercase tracking-[0.2em] text-[#C8A26A]">
            Другие мастера ателье
          </p>
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-3">
            {otherBarbers.map((other) => (
              <Link
                key={other.id}
                href={`/barbers/${other.slug}`}
                className="group flex items-center gap-4 border border-white/[0.08] bg-[#111114] p-4 transition-colors hover:border-[#C8A26A]/45"
              >
                <div className="relative h-20 w-16 shrink-0 overflow-hidden bg-[#18181B]">
                  <Image
                    src={other.avatarUrl}
                    alt={other.name}
                    fill
                    sizes="64px"
                    className="object-cover object-top grayscale transition-all duration-500 group-hover:grayscale-0"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="block font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#C8A26A]">
                    {other.grade}
                  </span>
                  <span className="mt-1 block truncate font-editorial text-2xl text-[#F4F1EA]">
                    {other.name}
                  </span>
                  <span className="mt-0.5 block font-mono-tech text-[10px] text-[#9B9BA4]">
                    {other.nextSlotLabel}
                  </span>
                </div>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-[#9B9BA4] transition-colors group-hover:text-[#C8A26A]" />
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
