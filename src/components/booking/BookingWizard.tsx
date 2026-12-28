"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CalendarOff,
  Check,
  CheckCircle2,
  Clock,
  Loader2,
  Send,
  Sparkles,
  Star,
  User,
} from "lucide-react";
import {
  BARBERS,
  SERVICE_CATEGORIES,
  SERVICES,
  SHOP_INFO,
  getBarberServiceTerms,
  type BarberItem,
  type ServiceCategoryItem,
  type ServiceItem,
} from "@/lib/mock-data";
import { formatDuration, formatUzs } from "@/lib/format";
import {
  formatDateRuLong,
  getUpcomingDemoDates,
  type DemoDateOption,
} from "@/lib/demo-slots";

type BookingStep = 1 | 2 | 3 | 4 | 5;

const STEPS_META: Array<{ step: BookingStep; label: string }> = [
  { step: 1, label: "Услуга" },
  { step: 2, label: "Мастер" },
  { step: 3, label: "Дата и время" },
  { step: 4, label: "Контакты" },
  { step: 5, label: "Готово" },
];

interface ApiSlotsResponse {
  date: string;
  available: boolean;
  reasonCode: string | null;
  reasonText: string | null;
  durationMin: number;
  priceUzs: number;
  slots: Array<{ time: string; endTime: string }>;
}

interface ConfirmedBookingState {
  id: string;
  code: string;
  publicToken: string;
  telegramDeepLink: string;
  serviceName: string;
  barberName: string;
  barberGrade: string;
  date: string;
  time: string;
  durationMin: number;
  priceUzs: number;
  clientName: string;
  clientPhone: string;
  comment: string;
}

interface BookingWizardProps {
  categories?: ServiceCategoryItem[];
  services?: ServiceItem[];
  barbers?: BarberItem[];
}

function getSlotPeriod(time: string): "morning" | "day" | "evening" {
  const hour = Number(time.split(":")[0] ?? "12");
  if (hour < 12) return "morning";
  if (hour < 18) return "day";
  return "evening";
}

function isValidTimeFormat(value: string | null): value is string {
  return Boolean(value && /^\d{2}:\d{2}$/.test(value));
}

function isValidDateFormat(value: string | null): value is string {
  return Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value));
}

export function BookingWizard({
  categories = SERVICE_CATEGORIES,
  services = SERVICES,
  barbers = BARBERS,
}: BookingWizardProps) {
  const searchParams = useSearchParams();

  const [initialized, setInitialized] = useState(false);
  const [step, setStep] = useState<BookingStep>(1);
  const [serviceCategoryFilter, setServiceCategoryFilter] =
    useState<string>("all");
  const [restrictToBarberServices, setRestrictToBarberServices] =
    useState<boolean>(false);

  const [selectedServiceId, setSelectedServiceId] = useState<string>("");
  const [selectedBarberId, setSelectedBarberId] = useState<string>("");
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [selectedTime, setSelectedTime] = useState<string>("");

  const [upcomingDates, setUpcomingDates] = useState<DemoDateOption[] | null>(
    null
  );

  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotsData, setSlotsData] = useState<ApiSlotsResponse | null>(null);
  const [slotsError, setSlotsError] = useState<string | null>(null);
  const [slotsRefreshKey, setSlotsRefreshKey] = useState(0);

  const [clientName, setClientName] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [comment, setComment] = useState("");
  const [formErrors, setFormErrors] = useState<{
    name?: string;
    phone?: string;
  }>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [conflictBanner, setConflictBanner] = useState<string | null>(null);

  const [confirmed, setConfirmed] = useState<ConfirmedBookingState | null>(
    null
  );

  const activeBarbers = useMemo(
    () =>
      barbers
        .filter((b) => b.isActive)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [barbers]
  );

  const selectedService = useMemo(
    () => services.find((s) => s.id === selectedServiceId) ?? null,
    [services, selectedServiceId]
  );

  const selectedBarber = useMemo(
    () => activeBarbers.find((b) => b.id === selectedBarberId) ?? null,
    [activeBarbers, selectedBarberId]
  );

  const selectedTerms = useMemo(() => {
    if (!selectedService) return null;
    if (!selectedBarber) {
      return {
        priceUzs: selectedService.priceUzs,
        durationMin: selectedService.durationMin,
        isCustomPrice: false,
      };
    }
    return getBarberServiceTerms(selectedBarber, selectedService);
  }, [selectedBarber, selectedService]);

  // Предвыбор из query-параметров (?service=&barber=&date=&time=)
  useEffect(() => {
    if (initialized) return;

    const pService = searchParams.get("service");
    const pBarber = searchParams.get("barber");
    const pDate = searchParams.get("date");
    const pTime = searchParams.get("time");

    const foundService = pService
      ? services.find((s) => s.slug === pService || s.id === pService) ?? null
      : null;
    let foundBarber = pBarber
      ? activeBarbers.find((b) => b.slug === pBarber || b.id === pBarber) ??
        null
      : null;

    if (
      foundService &&
      foundBarber &&
      !foundBarber.serviceIds.includes(foundService.id)
    ) {
      foundBarber = null;
    }

    const resolvedDate = isValidDateFormat(pDate) ? pDate : "";
    const resolvedTime = isValidTimeFormat(pTime) ? pTime : "";

    if (foundService) setSelectedServiceId(foundService.id);
    if (foundBarber) {
      setSelectedBarberId(foundBarber.id);
      if (!foundService) {
        setRestrictToBarberServices(true);
      }
    }
    if (resolvedDate) setSelectedDate(resolvedDate);
    if (resolvedTime) setSelectedTime(resolvedTime);

    if (foundService && foundBarber && resolvedDate && resolvedTime) {
      setStep(4);
    } else if (foundService && foundBarber) {
      setStep(3);
    } else if (foundService) {
      setStep(2);
    } else {
      setStep(1);
    }

    setInitialized(true);
  }, [activeBarbers, initialized, searchParams, services]);

  // Генерация 14 дат в Asia/Tashkent только на клиенте (без hydration mismatch)
  useEffect(() => {
    const dates = getUpcomingDemoDates(selectedBarber, 14);
    setUpcomingDates(dates);

    if (!selectedDate) {
      const firstWorking = dates.find((d) => !d.isDayOff) ?? dates[0];
      if (firstWorking) setSelectedDate(firstWorking.date);
    } else if (!dates.some((d) => d.date === selectedDate)) {
      const firstWorking = dates.find((d) => !d.isDayOff) ?? dates[0];
      if (firstWorking) setSelectedDate(firstWorking.date);
    }
  }, [selectedBarber, selectedDate]);

  // Загрузка реальных свободных слотов через GET /api/slots
  useEffect(() => {
    if (!selectedBarber || !selectedService || !selectedDate || !upcomingDates) {
      return;
    }

    const controller = new AbortController();
    setSlotsLoading(true);
    setSlotsError(null);

    const qs = new URLSearchParams({
      barberId: selectedBarber.id,
      serviceId: selectedService.id,
      date: selectedDate,
    });

    fetch(`/api/slots?${qs.toString()}`, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async (res) => {
        const json = (await res.json()) as ApiSlotsResponse & { error?: string };
        if (!res.ok) {
          throw new Error(json.error || "Не удалось загрузить свободные слоты");
        }
        setSlotsData(json);
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === "AbortError") return;
        setSlotsError(
          err instanceof Error ? err.message : "Ошибка загрузки расписания"
        );
        setSlotsData(null);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setSlotsLoading(false);
        }
      });

    return () => controller.abort();
  }, [selectedBarber, selectedService, selectedDate, upcomingDates, slotsRefreshKey]);

  const eligibleBarbers = useMemo(() => {
    if (!selectedService) return activeBarbers;
    return activeBarbers.filter((barber) =>
      barber.serviceIds.includes(selectedService.id)
    );
  }, [activeBarbers, selectedService]);

  const visibleServices = useMemo(() => {
    let list = [...services].sort((a, b) => a.sortOrder - b.sortOrder);
    if (restrictToBarberServices && selectedBarber) {
      list = list.filter((s) => selectedBarber.serviceIds.includes(s.id));
    }
    if (serviceCategoryFilter !== "all") {
      list = list.filter((s) => s.categorySlug === serviceCategoryFilter);
    }
    return list;
  }, [restrictToBarberServices, selectedBarber, serviceCategoryFilter, services]);

  const groupedSlots = useMemo(() => {
    const groups: Record<
      "morning" | "day" | "evening",
      Array<{ time: string; endTime: string }>
    > = {
      morning: [],
      day: [],
      evening: [],
    };
    if (!slotsData || !slotsData.available) return groups;
    for (const slot of slotsData.slots) {
      groups[getSlotPeriod(slot.time)].push(slot);
    }
    return groups;
  }, [slotsData]);

  const nextWorkingDate = useMemo(() => {
    if (!upcomingDates) return null;
    return (
      upcomingDates.find((d) => !d.isDayOff && d.date !== selectedDate) ?? null
    );
  }, [upcomingDates, selectedDate]);

  const canNavigateToStep = (target: BookingStep): boolean => {
    if (confirmed) return false;
    if (target === 1) return true;
    if (target === 2) return Boolean(selectedService);
    if (target === 3) return Boolean(selectedService && selectedBarber);
    if (target === 4) {
      return Boolean(
        selectedService && selectedBarber && selectedDate && selectedTime
      );
    }
    return false;
  };

  const handleSelectService = (service: ServiceItem) => {
    setSelectedServiceId(service.id);
    setConflictBanner(null);

    if (selectedBarber && selectedBarber.serviceIds.includes(service.id)) {
      if (selectedDate && selectedTime) {
        setStep(4);
      } else {
        setStep(3);
      }
      return;
    }

    setSelectedBarberId("");
    setSelectedTime("");
    setRestrictToBarberServices(false);
    setStep(2);
  };

  const handleSelectBarber = (barber: BarberItem) => {
    setSelectedBarberId(barber.id);
    setSelectedTime("");
    setConflictBanner(null);
    setStep(3);
  };

  const handleSelectAnyBarber = () => {
    const first = eligibleBarbers[0];
    if (!first) return;
    handleSelectBarber(first);
  };

  const handleSelectDate = (date: string) => {
    setSelectedDate(date);
    setSelectedTime("");
    setConflictBanner(null);
  };

  const handleSelectTime = (time: string) => {
    setSelectedTime(time);
    setConflictBanner(null);
    setSubmitError(null);
    setStep(4);
  };

  const handleConfirmSubmit = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    if (!selectedService || !selectedBarber || !selectedDate || !selectedTime) {
      return;
    }

    const errors: { name?: string; phone?: string } = {};
    const trimmedName = clientName.trim();
    const digitsCount = clientPhone.replace(/\D/g, "").length;

    if (trimmedName.length < 2) {
      errors.name = "Укажите имя (минимум 2 символа)";
    }
    if (digitsCount < 9) {
      errors.phone = "Введите корректный номер телефона (минимум 9 цифр)";
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    setFormErrors({});
    setSubmitError(null);
    setConflictBanner(null);
    setSubmitting(true);

    try {
      const response = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          barberId: selectedBarber.id,
          serviceId: selectedService.id,
          date: selectedDate,
          time: selectedTime,
          clientName: trimmedName,
          clientPhone: clientPhone.trim(),
          comment: comment.trim() || undefined,
          source: "WEB",
        }),
      });

      const payload = (await response.json()) as {
        error?: string;
        code?: string;
        availableSlots?: string[];
        telegramDeepLink?: string;
        booking?: {
          id: string;
          code: string;
          publicToken: string;
          date: string;
          time: string;
          durationMin: number;
          priceUzs: number;
          clientComment: string | null;
          barber: { name: string; grade: string };
          service: { name: string };
          client: { name: string; phone: string | null };
        };
      };

      if (response.status === 409) {
        const message =
          payload.error ||
          "Выбранное время уже занято. Пожалуйста, выберите другой слот.";
        setConflictBanner(message);

        if (Array.isArray(payload.availableSlots)) {
          setSlotsData((prev) =>
            prev
              ? {
                  ...prev,
                  available: payload.availableSlots!.length > 0,
                  slots: payload.availableSlots!.map((t) => ({
                    time: t,
                    endTime: t,
                  })),
                }
              : null
          );
        }

        setSelectedTime("");
        setSlotsRefreshKey((k) => k + 1);
        setStep(3);
        return;
      }

      if (!response.ok || !payload.booking) {
        setSubmitError(
          payload.error || "Не удалось создать запись. Попробуйте ещё раз."
        );
        return;
      }

      setConfirmed({
        id: payload.booking.id,
        code: payload.booking.code,
        publicToken: payload.booking.publicToken,
        telegramDeepLink:
          payload.telegramDeepLink ||
          `https://t.me/${SHOP_INFO.telegramBotUsername}?start=booking_${payload.booking.publicToken}`,
        serviceName: payload.booking.service.name,
        barberName: payload.booking.barber.name,
        barberGrade: payload.booking.barber.grade,
        date: payload.booking.date,
        time: payload.booking.time,
        durationMin: payload.booking.durationMin,
        priceUzs: payload.booking.priceUzs,
        clientName: payload.booking.client.name,
        clientPhone: payload.booking.client.phone || clientPhone.trim(),
        comment: payload.booking.clientComment || "",
      });
      setStep(5);
    } catch {
      setSubmitError(
        "Ошибка сети при отправке записи. Проверьте подключение и попробуйте снова."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetWizard = () => {
    setConfirmed(null);
    setSelectedServiceId("");
    setSelectedBarberId("");
    setSelectedTime("");
    setRestrictToBarberServices(false);
    setServiceCategoryFilter("all");
    setClientName("");
    setClientPhone("");
    setComment("");
    setFormErrors({});
    setSubmitError(null);
    setConflictBanner(null);
    setStep(1);
  };

  return (
    <div className="space-y-10">
      {/* Horizontal Stepper */}
      <nav
        aria-label="Этапы записи"
        className="hairline-t hairline-b grid grid-cols-5 gap-2 py-4 sm:gap-4"
      >
        {STEPS_META.map((item) => {
          const isCurrent = step === item.step;
          const isDone = step > item.step || (confirmed && item.step === 5);
          const clickable = canNavigateToStep(item.step);

          return (
            <button
              key={item.step}
              type="button"
              disabled={!clickable}
              onClick={() => clickable && setStep(item.step)}
              className={`group flex items-center gap-2 text-left transition-colors sm:gap-3 ${
                clickable ? "cursor-pointer" : "cursor-default"
              }`}
            >
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center border font-mono-tech text-[11px] transition-colors sm:h-8 sm:w-8 ${
                  isCurrent
                    ? "border-[#C8A26A] bg-[#C8A26A] font-semibold text-[#09090B]"
                    : isDone
                    ? "border-[#C8A26A]/60 bg-[#C8A26A]/15 text-[#C8A26A]"
                    : "border-white/[0.12] bg-[#111114] text-[#9B9BA4]"
                }`}
              >
                {isDone && item.step !== 5 ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  `0${item.step}`
                )}
              </span>
              <span
                className={`hidden truncate text-xs uppercase tracking-[0.14em] sm:inline ${
                  isCurrent
                    ? "text-[#F4F1EA]"
                    : isDone
                    ? "text-[#C8A26A]"
                    : "text-[#9B9BA4]"
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Step 5 — Real Confirmation Screen */}
      {step === 5 && confirmed ? (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="mx-auto max-w-3xl border border-[#C8A26A]/35 bg-[#111114] p-7 sm:p-11"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="inline-flex items-center gap-2.5 border border-[#C8A26A]/45 bg-[#C8A26A]/10 px-3.5 py-1.5 font-mono-tech text-[11px] uppercase tracking-[0.16em] text-[#C8A26A]">
              <CheckCircle2 className="h-4 w-4" />
              Запись подтверждена
            </div>
            <span className="font-mono-tech text-sm text-[#F4F1EA]">
              #{confirmed.code}
            </span>
          </div>

          <h2 className="mt-6 font-editorial text-4xl text-[#F4F1EA] sm:text-5xl">
            Ждём вас в <span className="italic text-[#C8A26A]">NOIR ATELIER</span>
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#9B9BA4]">
            Время закреплено за вами в расписании мастера. При желании
            подключите Telegram-бота для автоматических напоминаний.
          </p>

          <div className="hairline-t hairline-b mt-8 grid grid-cols-1 gap-6 py-7 sm:grid-cols-2">
            <div>
              <span className="block font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#9B9BA4]">
                Услуга и длительность
              </span>
              <p className="mt-1 font-editorial text-2xl text-[#F4F1EA]">
                {confirmed.serviceName}
              </p>
              <p className="mt-0.5 font-mono-tech text-xs text-[#9B9BA4]">
                {formatDuration(confirmed.durationMin)}
              </p>
            </div>

            <div>
              <span className="block font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#9B9BA4]">
                Мастер
              </span>
              <p className="mt-1 font-editorial text-2xl text-[#F4F1EA]">
                {confirmed.barberName}
              </p>
              <p className="mt-0.5 font-mono-tech text-xs text-[#C8A26A]">
                {confirmed.barberGrade}
              </p>
            </div>

            <div>
              <span className="block font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#9B9BA4]">
                Дата и время (Ташкент)
              </span>
              <p className="mt-1 font-mono-tech text-base text-[#F4F1EA]">
                {formatDateRuLong(confirmed.date)} · {confirmed.time}
              </p>
              <p className="mt-0.5 text-xs text-[#9B9BA4]">
                {SHOP_INFO.address}
              </p>
            </div>

            <div>
              <span className="block font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#9B9BA4]">
                Гость и стоимость
              </span>
              <p className="mt-1 text-sm text-[#F4F1EA]">
                {confirmed.clientName} ·{" "}
                <span className="font-mono-tech">{confirmed.clientPhone}</span>
              </p>
              <p className="mt-1 font-mono-tech text-lg text-[#C8A26A]">
                {formatUzs(confirmed.priceUzs)}
              </p>
            </div>
          </div>

          {confirmed.comment && (
            <div className="mt-5 border border-white/[0.08] bg-[#09090B]/60 p-4 text-sm text-[#9B9BA4]">
              <span className="block font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[#C8A26A]">
                Комментарий к визиту
              </span>
              <p className="mt-1 text-[#F4F1EA]/85">{confirmed.comment}</p>
            </div>
          )}

          {/* Real Telegram Deep Link */}
          <div className="mt-8 space-y-3 border border-[#C8A26A]/30 bg-[#C8A26A]/[0.06] p-5 sm:p-6">
            <p className="text-sm text-[#F4F1EA]">
              Подключите Telegram, чтобы получить мгновенное подтверждение,
              напоминание за <strong>24 часа</strong> (с кнопками переноса и
              отмены) и за <strong>1 час</strong> до визита.
            </p>
            <a
              href={confirmed.telegramDeepLink}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex w-full items-center justify-center gap-2 bg-[#C8A26A] px-6 py-4 text-xs font-semibold uppercase tracking-[0.18em] text-[#09090B] transition-colors hover:bg-[#F4F1EA] sm:w-auto"
            >
              <Send className="h-4 w-4" />
              Получать напоминания в Telegram
              <ArrowUpRight className="h-4 w-4" />
            </a>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleResetWizard}
              className="border border-white/[0.14] px-6 py-3 text-xs uppercase tracking-[0.16em] text-[#F4F1EA] transition-colors hover:border-[#C8A26A] hover:text-[#C8A26A]"
            >
              Создать новую запись
            </button>
            <Link
              href="/"
              className="px-4 py-3 text-xs uppercase tracking-[0.16em] text-[#9B9BA4] transition-colors hover:text-[#F4F1EA]"
            >
              На главную
            </Link>
          </div>
        </motion.div>
      ) : (
        /* Steps 1–4 Grid with Sticky Summary */
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-8">
            <AnimatePresence mode="wait">
              {/* STEP 1: SERVICE */}
              {step === 1 && (
                <motion.div
                  key="step-1"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.28 }}
                  className="space-y-6"
                >
                  <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                      <span className="font-mono-tech text-[10px] uppercase tracking-[0.2em] text-[#C8A26A]">
                        Шаг 01 / 04
                      </span>
                      <h2 className="mt-1.5 font-editorial text-3xl text-[#F4F1EA] sm:text-4xl">
                        Выберите услугу
                      </h2>
                    </div>

                    {selectedBarber && restrictToBarberServices && (
                      <div className="flex items-center gap-3 border border-[#C8A26A]/40 bg-[#C8A26A]/10 px-3.5 py-2 text-xs text-[#F4F1EA]">
                        <span>Услуги мастера: {selectedBarber.name}</span>
                        <button
                          type="button"
                          onClick={() => setRestrictToBarberServices(false)}
                          className="font-mono-tech text-[10px] uppercase tracking-[0.12em] text-[#C8A26A] underline-offset-4 hover:underline"
                        >
                          Показать все
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Category Filter */}
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setServiceCategoryFilter("all")}
                      className={`border px-3.5 py-2 text-[11px] uppercase tracking-[0.14em] transition-colors ${
                        serviceCategoryFilter === "all"
                          ? "border-[#C8A26A] bg-[#C8A26A] font-semibold text-[#09090B]"
                          : "border-white/[0.1] bg-[#111114] text-[#9B9BA4] hover:border-white/[0.25] hover:text-[#F4F1EA]"
                      }`}
                    >
                      Все
                    </button>
                    {categories.map((category) => (
                      <button
                        key={category.id}
                        type="button"
                        onClick={() => setServiceCategoryFilter(category.slug)}
                        className={`border px-3.5 py-2 text-[11px] uppercase tracking-[0.14em] transition-colors ${
                          serviceCategoryFilter === category.slug
                            ? "border-[#C8A26A] bg-[#C8A26A] font-semibold text-[#09090B]"
                            : "border-white/[0.1] bg-[#111114] text-[#9B9BA4] hover:border-white/[0.25] hover:text-[#F4F1EA]"
                        }`}
                      >
                        {category.name}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {visibleServices.map((service) => {
                      const isSelected = service.id === selectedServiceId;
                      const terms = selectedBarber
                        ? getBarberServiceTerms(selectedBarber, service)
                        : {
                            priceUzs: service.priceUzs,
                            durationMin: service.durationMin,
                            isCustomPrice: false,
                          };

                      return (
                        <button
                          key={service.id}
                          type="button"
                          onClick={() => handleSelectService(service)}
                          className={`group flex flex-col justify-between border p-5 text-left transition-all duration-300 ${
                            isSelected
                              ? "border-[#C8A26A] bg-[#C8A26A]/10"
                              : "border-white/[0.08] bg-[#111114] hover:border-[#C8A26A]/50"
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              {service.isPopular ? (
                                <span className="inline-flex items-center gap-1 font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[#C8A26A]">
                                  <Sparkles className="h-3 w-3" />
                                  Популярное
                                </span>
                              ) : (
                                <span className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[#9B9BA4]">
                                  Услуга
                                </span>
                              )}
                              <span className="inline-flex items-center gap-1 font-mono-tech text-[11px] text-[#9B9BA4]">
                                <Clock className="h-3 w-3 text-[#C8A26A]" />
                                {formatDuration(terms.durationMin)}
                              </span>
                            </div>

                            <p className="mt-3 font-editorial text-2xl text-[#F4F1EA]">
                              {service.name}
                            </p>
                            <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#9B9BA4]">
                              {service.description}
                            </p>
                          </div>

                          <div className="hairline-t mt-5 flex items-center justify-between pt-4">
                            <span className="font-mono-tech text-base text-[#F4F1EA]">
                              {formatUzs(terms.priceUzs)}
                            </span>
                            <span className="inline-flex items-center gap-1 text-[11px] uppercase tracking-[0.14em] text-[#C8A26A]">
                              Выбрать
                              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </motion.div>
              )}

              {/* STEP 2: BARBER */}
              {step === 2 && selectedService && (
                <motion.div
                  key="step-2"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.28 }}
                  className="space-y-6"
                >
                  <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                      <span className="font-mono-tech text-[10px] uppercase tracking-[0.2em] text-[#C8A26A]">
                        Шаг 02 / 04
                      </span>
                      <h2 className="mt-1.5 font-editorial text-3xl text-[#F4F1EA] sm:text-4xl">
                        Выберите мастера
                      </h2>
                    </div>

                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.14em] text-[#9B9BA4] transition-colors hover:text-[#F4F1EA]"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />К услугам
                    </button>
                  </div>

                  {/* Quick Any Free Barber Button */}
                  <button
                    type="button"
                    onClick={handleSelectAnyBarber}
                    className="flex w-full items-center justify-between gap-4 border border-dashed border-[#C8A26A]/50 bg-[#C8A26A]/[0.06] p-5 text-left transition-colors hover:border-[#C8A26A] hover:bg-[#C8A26A]/10"
                  >
                    <div className="flex items-center gap-4">
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center border border-[#C8A26A]/40 bg-[#09090B] text-[#C8A26A]">
                        <User className="h-5 w-5" />
                      </span>
                      <div>
                        <p className="font-editorial text-2xl text-[#F4F1EA]">
                          Любой свободный мастер
                        </p>
                        <p className="mt-0.5 text-xs text-[#9B9BA4]">
                          Подберём первого доступного специалиста для услуги «
                          {selectedService.name}»
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-[#C8A26A]" />
                  </button>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {eligibleBarbers.map((barber) => {
                      const isSelected = barber.id === selectedBarberId;
                      const terms = getBarberServiceTerms(
                        barber,
                        selectedService
                      );

                      return (
                        <button
                          key={barber.id}
                          type="button"
                          onClick={() => handleSelectBarber(barber)}
                          className={`group flex flex-col justify-between border p-5 text-left transition-all duration-300 ${
                            isSelected
                              ? "border-[#C8A26A] bg-[#C8A26A]/10"
                              : "border-white/[0.08] bg-[#111114] hover:border-[#C8A26A]/50"
                          }`}
                        >
                          <div className="flex items-start gap-4">
                            <div className="relative h-20 w-16 shrink-0 overflow-hidden border border-white/[0.08] bg-[#18181B]">
                              <Image
                                src={barber.avatarUrl}
                                alt={barber.name}
                                fill
                                sizes="64px"
                                className="object-cover object-top grayscale transition-all duration-500 group-hover:grayscale-0"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <span className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#C8A26A]">
                                {barber.grade}
                              </span>
                              <p className="mt-1 truncate font-editorial text-2xl text-[#F4F1EA]">
                                {barber.name}
                              </p>
                              <div className="mt-1.5 flex items-center gap-3 font-mono-tech text-[11px] text-[#9B9BA4]">
                                <span className="inline-flex items-center gap-1 text-[#F4F1EA]">
                                  <Star className="h-3 w-3 fill-[#C8A26A] text-[#C8A26A]" />
                                  {barber.rating.toFixed(2)}
                                </span>
                                <span>Стаж {barber.experienceYears} лет</span>
                              </div>
                            </div>
                          </div>

                          <div className="hairline-t mt-5 flex items-center justify-between pt-4">
                            <div>
                              <span className="block font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[#9B9BA4]">
                                {barber.nextSlotLabel}
                              </span>
                              <span className="font-mono-tech text-sm text-[#F4F1EA]">
                                {formatUzs(terms.priceUzs)}
                              </span>
                            </div>
                            <span className="inline-flex items-center gap-1 text-[11px] uppercase tracking-[0.14em] text-[#C8A26A]">
                              Выбрать
                              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </motion.div>
              )}

              {/* STEP 3: DATE & REAL LIVE TIME SLOTS */}
              {step === 3 && selectedService && selectedBarber && (
                <motion.div
                  key="step-3"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.28 }}
                  className="space-y-6"
                >
                  <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                      <span className="font-mono-tech text-[10px] uppercase tracking-[0.2em] text-[#C8A26A]">
                        Шаг 03 / 04 · Asia/Tashkent
                      </span>
                      <h2 className="mt-1.5 font-editorial text-3xl text-[#F4F1EA] sm:text-4xl">
                        Дата и свободное время
                      </h2>
                    </div>

                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.14em] text-[#9B9BA4] transition-colors hover:text-[#F4F1EA]"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />К мастерам
                    </button>
                  </div>

                  {/* 409 Conflict Banner */}
                  {conflictBanner && (
                    <div className="flex items-start gap-3 border border-amber-500/45 bg-amber-500/10 p-4 text-sm text-amber-100">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#C8A26A]" />
                      <div>
                        <p className="font-medium text-[#F4F1EA]">
                          {conflictBanner}
                        </p>
                        <p className="mt-0.5 text-xs text-[#F4F1EA]/75">
                          Список свободных окон ниже обновлён автоматически.
                          Ваши контактные данные сохранены.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* 14-day Horizontal Date Picker */}
                  <div className="overflow-x-auto pb-2">
                    <div className="flex min-w-max gap-2">
                      {!upcomingDates
                        ? Array.from({ length: 7 }).map((_, idx) => (
                            <div
                              key={idx}
                              className="h-[78px] w-[78px] animate-pulse border border-white/[0.06] bg-[#111114]"
                            />
                          ))
                        : upcomingDates.map((item) => {
                            const isSelected = item.date === selectedDate;
                            return (
                              <button
                                key={item.date}
                                type="button"
                                onClick={() => handleSelectDate(item.date)}
                                className={`flex w-[78px] flex-col items-center justify-center border px-2 py-3 text-center transition-colors ${
                                  isSelected
                                    ? "border-[#C8A26A] bg-[#C8A26A] text-[#09090B]"
                                    : item.isDayOff
                                    ? "border-white/[0.05] bg-[#09090B]/60 text-[#9B9BA4]/50 hover:border-white/[0.14]"
                                    : "border-white/[0.1] bg-[#111114] text-[#F4F1EA] hover:border-[#C8A26A]/55"
                                }`}
                              >
                                <span
                                  className={`font-mono-tech text-[10px] uppercase tracking-[0.08em] ${
                                    isSelected
                                      ? "text-[#09090B]/75"
                                      : "text-[#9B9BA4]"
                                  }`}
                                >
                                  {item.isToday
                                    ? "Сегод."
                                    : item.isTomorrow
                                    ? "Завтра"
                                    : item.weekdayShort}
                                </span>
                                <span className="mt-1 font-mono-tech text-lg font-medium">
                                  {item.dayNum}
                                </span>
                                <span
                                  className={`text-[10px] ${
                                    isSelected
                                      ? "text-[#09090B]/75"
                                      : "text-[#9B9BA4]"
                                  }`}
                                >
                                  {item.isDayOff ? "вых." : item.monthShort}
                                </span>
                              </button>
                            );
                          })}
                    </div>
                  </div>

                  {/* Slots Grid Grouped by Time of Day */}
                  <div className="border border-white/[0.08] bg-[#111114] p-6 sm:p-7">
                    {slotsLoading || (!slotsData && !slotsError) ? (
                      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5">
                        {Array.from({ length: 10 }).map((_, idx) => (
                          <div
                            key={idx}
                            className="h-11 animate-pulse border border-white/[0.06] bg-[#18181B]"
                          />
                        ))}
                      </div>
                    ) : slotsError ? (
                      <div className="border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200">
                        {slotsError}
                      </div>
                    ) : slotsData && !slotsData.available && slotsData.reasonCode ? (
                      <div className="space-y-4">
                        <div className="flex items-start gap-3">
                          <CalendarOff className="mt-0.5 h-5 w-5 shrink-0 text-[#C8A26A]" />
                          <div>
                            <p className="text-sm font-medium text-[#F4F1EA]">
                              {slotsData.reasonText ||
                                "У мастера выходной в этот день"}
                            </p>
                            <p className="mt-1 text-xs text-[#9B9BA4]">
                              Выберите другой день у {selectedBarber.name} или
                              посмотрите свободные окна у другого мастера.
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-3">
                          {nextWorkingDate && (
                            <button
                              type="button"
                              onClick={() =>
                                handleSelectDate(nextWorkingDate.date)
                              }
                              className="bg-[#C8A26A] px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#09090B] transition-colors hover:bg-[#F4F1EA]"
                            >
                              Ближайший рабочий: {nextWorkingDate.fullLabel}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setStep(2)}
                            className="border border-white/[0.14] px-5 py-2.5 text-[11px] uppercase tracking-[0.14em] text-[#F4F1EA] transition-colors hover:border-[#C8A26A] hover:text-[#C8A26A]"
                          >
                            Выбрать другого мастера
                          </button>
                        </div>
                      </div>
                    ) : !slotsData || slotsData.slots.length === 0 ? (
                      <div className="space-y-4">
                        <p className="text-sm text-[#9B9BA4]">
                          На {formatDateRuLong(selectedDate)} свободных окон для
                          выбранной длительности не осталось.
                        </p>
                        {nextWorkingDate && (
                          <button
                            type="button"
                            onClick={() =>
                              handleSelectDate(nextWorkingDate.date)
                            }
                            className="border border-[#C8A26A]/60 px-5 py-2.5 text-[11px] uppercase tracking-[0.14em] text-[#C8A26A] transition-colors hover:bg-[#C8A26A] hover:text-[#09090B]"
                          >
                            Перейти на {nextWorkingDate.fullLabel}
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-6">
                        {(
                          [
                            { key: "morning", label: "Утро" },
                            { key: "day", label: "День" },
                            { key: "evening", label: "Вечер" },
                          ] as const
                        ).map((period) => {
                          const list = groupedSlots[period.key];
                          if (list.length === 0) return null;
                          return (
                            <div key={period.key}>
                              <p className="mb-3 font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#9B9BA4]">
                                {period.label}
                              </p>
                              <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5">
                                {list.map((slot) => {
                                  const isSelected = slot.time === selectedTime;
                                  return (
                                    <button
                                      key={slot.time}
                                      type="button"
                                      onClick={() =>
                                        handleSelectTime(slot.time)
                                      }
                                      className={`border py-2.5 font-mono-tech text-xs transition-colors ${
                                        isSelected
                                          ? "border-[#C8A26A] bg-[#C8A26A] font-semibold text-[#09090B]"
                                          : "border-white/[0.12] bg-[#18181B]/70 text-[#F4F1EA] hover:border-[#C8A26A] hover:text-[#C8A26A]"
                                      }`}
                                    >
                                      {slot.time}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </motion.div>
              )}

              {/* STEP 4: CLIENT DETAILS & REAL SUBMIT */}
              {step === 4 &&
                selectedService &&
                selectedBarber &&
                selectedDate &&
                selectedTime && (
                  <motion.div
                    key="step-4"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.28 }}
                    className="space-y-6"
                  >
                    <div className="flex flex-wrap items-end justify-between gap-4">
                      <div>
                        <span className="font-mono-tech text-[10px] uppercase tracking-[0.2em] text-[#C8A26A]">
                          Шаг 04 / 04
                        </span>
                        <h2 className="mt-1.5 font-editorial text-3xl text-[#F4F1EA] sm:text-4xl">
                          Контактные данные
                        </h2>
                      </div>

                      <button
                        type="button"
                        onClick={() => setStep(3)}
                        className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.14em] text-[#9B9BA4] transition-colors hover:text-[#F4F1EA]"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        Изменить время
                      </button>
                    </div>

                    <form
                      onSubmit={handleConfirmSubmit}
                      noValidate
                      className="space-y-5 border border-white/[0.08] bg-[#111114] p-6 sm:p-8"
                    >
                      {submitError && (
                        <div className="border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-200">
                          {submitError}
                        </div>
                      )}

                      <div>
                        <label
                          htmlFor="booking-name"
                          className="mb-2 block font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#9B9BA4]"
                        >
                          Ваше имя *
                        </label>
                        <input
                          id="booking-name"
                          type="text"
                          value={clientName}
                          onChange={(e) => {
                            setClientName(e.target.value);
                            if (formErrors.name) {
                              setFormErrors((prev) => ({
                                ...prev,
                                name: undefined,
                              }));
                            }
                          }}
                          placeholder="Например, Санжар"
                          className="w-full border border-white/[0.12] bg-[#09090B] px-4 py-3.5 text-sm text-[#F4F1EA] placeholder:text-[#9B9BA4]/50 focus:border-[#C8A26A] focus:outline-none"
                        />
                        {formErrors.name && (
                          <p className="mt-1.5 text-xs text-red-400">
                            {formErrors.name}
                          </p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="booking-phone"
                          className="mb-2 block font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#9B9BA4]"
                        >
                          Номер телефона *
                        </label>
                        <input
                          id="booking-phone"
                          type="tel"
                          value={clientPhone}
                          onChange={(e) => {
                            setClientPhone(e.target.value);
                            if (formErrors.phone) {
                              setFormErrors((prev) => ({
                                ...prev,
                                phone: undefined,
                              }));
                            }
                          }}
                          placeholder="+998 90 123 45 67"
                          className="w-full border border-white/[0.12] bg-[#09090B] px-4 py-3.5 font-mono-tech text-sm text-[#F4F1EA] placeholder:text-[#9B9BA4]/50 focus:border-[#C8A26A] focus:outline-none"
                        />
                        {formErrors.phone && (
                          <p className="mt-1.5 text-xs text-red-400">
                            {formErrors.phone}
                          </p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="booking-comment"
                          className="mb-2 block font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#9B9BA4]"
                        >
                          Комментарий (необязательно)
                        </label>
                        <textarea
                          id="booking-comment"
                          rows={3}
                          value={comment}
                          onChange={(e) => setComment(e.target.value)}
                          placeholder="Пожелания по форме, стайлингу или напитку..."
                          className="w-full resize-none border border-white/[0.12] bg-[#09090B] px-4 py-3 text-sm text-[#F4F1EA] placeholder:text-[#9B9BA4]/50 focus:border-[#C8A26A] focus:outline-none"
                        />
                      </div>

                      <p className="border border-white/[0.08] bg-[#09090B]/60 px-4 py-3 text-xs leading-relaxed text-[#9B9BA4]">
                        Слот бронируется мгновенно в реальной базе данных.
                        Оплата в ателье после визита (либо предоплата через
                        Paycom в Telegram-боте).
                      </p>

                      <button
                        type="submit"
                        disabled={submitting}
                        className="inline-flex w-full items-center justify-center gap-2 bg-[#C8A26A] px-7 py-4 text-xs font-semibold uppercase tracking-[0.18em] text-[#09090B] transition-colors hover:bg-[#F4F1EA] disabled:cursor-not-allowed disabled:opacity-70"
                      >
                        {submitting ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Подтверждаем запись...
                          </>
                        ) : (
                          <>
                            Подтвердить запись
                            <ArrowRight className="h-4 w-4" />
                          </>
                        )}
                      </button>
                    </form>
                  </motion.div>
                )}
            </AnimatePresence>
          </div>

          {/* Sticky Booking Summary */}
          <aside className="lg:col-span-4">
            <div className="border border-white/[0.08] bg-[#111114] p-6 sm:p-7 lg:sticky lg:top-28">
              <p className="font-mono-tech text-[10px] uppercase tracking-[0.2em] text-[#C8A26A]">
                Сводка записи
              </p>

              <div className="hairline-t mt-5 space-y-5 pt-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="block font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[#9B9BA4]">
                      Услуга
                    </span>
                    {selectedService ? (
                      <>
                        <p className="mt-1 font-editorial text-xl text-[#F4F1EA]">
                          {selectedService.name}
                        </p>
                        <p className="mt-0.5 font-mono-tech text-[11px] text-[#9B9BA4]">
                          {formatDuration(
                            selectedTerms?.durationMin ??
                              selectedService.durationMin
                          )}
                        </p>
                      </>
                    ) : (
                      <p className="mt-1 text-sm text-[#9B9BA4]/60">
                        Не выбрана
                      </p>
                    )}
                  </div>
                  {selectedService && (
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[#C8A26A] hover:underline"
                    >
                      Изм.
                    </button>
                  )}
                </div>

                <div className="hairline-t flex items-start justify-between gap-3 pt-4">
                  <div className="flex items-center gap-3">
                    {selectedBarber && (
                      <div className="relative h-12 w-10 shrink-0 overflow-hidden border border-white/[0.08] bg-[#18181B]">
                        <Image
                          src={selectedBarber.avatarUrl}
                          alt={selectedBarber.name}
                          fill
                          sizes="40px"
                          className="object-cover object-top"
                        />
                      </div>
                    )}
                    <div>
                      <span className="block font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[#9B9BA4]">
                        Мастер
                      </span>
                      {selectedBarber ? (
                        <>
                          <p className="mt-1 text-sm font-medium text-[#F4F1EA]">
                            {selectedBarber.name}
                          </p>
                          <p className="font-mono-tech text-[10px] uppercase tracking-[0.12em] text-[#C8A26A]">
                            {selectedBarber.grade}
                          </p>
                        </>
                      ) : (
                        <p className="mt-1 text-sm text-[#9B9BA4]/60">
                          Не выбран
                        </p>
                      )}
                    </div>
                  </div>
                  {selectedBarber && canNavigateToStep(2) && (
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[#C8A26A] hover:underline"
                    >
                      Изм.
                    </button>
                  )}
                </div>

                <div className="hairline-t flex items-start justify-between gap-3 pt-4">
                  <div>
                    <span className="block font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[#9B9BA4]">
                      Дата и время
                    </span>
                    {selectedDate && selectedTime ? (
                      <p className="mt-1 font-mono-tech text-sm text-[#F4F1EA]">
                        {formatDateRuLong(selectedDate)} · {selectedTime}
                      </p>
                    ) : selectedDate ? (
                      <p className="mt-1 font-mono-tech text-xs text-[#9B9BA4]">
                        {formatDateRuLong(selectedDate)} — выберите время
                      </p>
                    ) : (
                      <p className="mt-1 text-sm text-[#9B9BA4]/60">
                        Не выбраны
                      </p>
                    )}
                  </div>
                  {selectedTime && canNavigateToStep(3) && (
                    <button
                      type="button"
                      onClick={() => setStep(3)}
                      className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[#C8A26A] hover:underline"
                    >
                      Изм.
                    </button>
                  )}
                </div>
              </div>

              <div className="hairline-t mt-6 flex items-baseline justify-between pt-5">
                <span className="font-mono-tech text-[11px] uppercase tracking-[0.16em] text-[#9B9BA4]">
                  Итого
                </span>
                <span className="font-mono-tech text-2xl text-[#C8A26A]">
                  {selectedTerms ? formatUzs(selectedTerms.priceUzs) : "—"}
                </span>
              </div>

              <div className="hairline-t mt-5 pt-4 text-xs text-[#9B9BA4]">
                <p>{SHOP_INFO.address}</p>
                <p className="mt-1 font-mono-tech text-[11px]">
                  {SHOP_INFO.workingHours}
                </p>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
