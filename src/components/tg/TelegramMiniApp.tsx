"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Loader2,
  Scissors,
  User,
} from "lucide-react";
import {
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

interface TelegramThemeParams {
  bg_color?: string;
  secondary_bg_color?: string;
  text_color?: string;
  hint_color?: string;
  button_color?: string;
  button_text_color?: string;
}

interface TelegramWebApp {
  initData: string;
  initDataUnsafe?: {
    user?: {
      id?: number;
      first_name?: string;
      last_name?: string;
      username?: string;
    };
  };
  themeParams?: TelegramThemeParams;
  ready: () => void;
  expand: () => void;
}

declare global {
  interface Window {
    Telegram?: {
      WebApp?: TelegramWebApp;
    };
  }
}

interface MyBookingRow {
  id: string;
  date: string;
  time: string;
  endTime: string;
  status: string;
  priceUzs: number;
  durationMin: number;
  barber: { id: string; name: string; grade: string; slug: string };
  service: { id: string; name: string; durationMin: number };
}

interface TelegramMiniAppProps {
  categories: ServiceCategoryItem[];
  services: ServiceItem[];
  barbers: BarberItem[];
}

const STATUS_LABELS: Record<string, string> = {
  PENDING: "Ожидает оплаты",
  CONFIRMED: "Подтверждена",
  COMPLETED: "Завершена",
  CANCELLED: "Отменена",
  NO_SHOW: "Неявка",
};

export function TelegramMiniApp({
  categories,
  services,
  barbers,
}: TelegramMiniAppProps) {
  const [initData, setInitData] = useState("");
  const [userName, setUserName] = useState("");
  const [authReady, setAuthReady] = useState(false);

  const [tab, setTab] = useState<"book" | "my">("book");
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [activeCat, setActiveCat] = useState("all");

  const [selectedServiceId, setSelectedServiceId] = useState("");
  const [selectedBarberId, setSelectedBarberId] = useState("");
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedTime, setSelectedTime] = useState("");
  const [phone, setPhone] = useState("");
  const [dates, setDates] = useState<DemoDateOption[]>([]);

  const [slots, setSlots] = useState<Array<{ time: string }>>([]);
  const [slotsReason, setSlotsReason] = useState<string | null>(null);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [myBookings, setMyBookings] = useState<MyBookingRow[]>([]);
  const [myLoading, setMyLoading] = useState(false);

  const [rescheduleTarget, setRescheduleTarget] = useState<MyBookingRow | null>(
    null
  );
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [rescheduleSlots, setRescheduleSlots] = useState<Array<{ time: string }>>(
    []
  );

  // Инициализация Telegram WebApp SDK и темы
  useEffect(() => {
    const applyTheme = () => {
      const wa = window.Telegram?.WebApp;
      if (!wa) {
        setAuthReady(true);
        return;
      }

      wa.ready();
      wa.expand();

      const tp = wa.themeParams;
      const root = document.documentElement;
      if (tp?.bg_color) root.style.setProperty("--tg-theme-bg-color", tp.bg_color);
      if (tp?.secondary_bg_color)
        root.style.setProperty(
          "--tg-theme-secondary-bg-color",
          tp.secondary_bg_color
        );
      if (tp?.text_color)
        root.style.setProperty("--tg-theme-text-color", tp.text_color);
      if (tp?.hint_color)
        root.style.setProperty("--tg-theme-hint-color", tp.hint_color);
      if (tp?.button_color)
        root.style.setProperty("--tg-theme-button-color", tp.button_color);
      if (tp?.button_text_color)
        root.style.setProperty(
          "--tg-theme-button-text-color",
          tp.button_text_color
        );

      const rawInit = wa.initData || "";
      setInitData(rawInit);

      const u = wa.initDataUnsafe?.user;
      if (u) {
        setUserName([u.first_name, u.last_name].filter(Boolean).join(" "));
      }

      if (rawInit) {
        fetch("/api/tg/auth", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ initData: rawInit }),
        })
          .then(async (res) => {
            const data = (await res.json()) as {
              user?: { fullName: string };
              client?: { phone: string | null };
            };
            if (res.ok) {
              if (data.user?.fullName) setUserName(data.user.fullName);
              if (data.client?.phone) setPhone(data.client.phone);
            }
          })
          .finally(() => setAuthReady(true));
      } else {
        setAuthReady(true);
      }
    };

    const timer = window.setTimeout(applyTheme, 120);
    return () => window.clearTimeout(timer);
  }, []);

  const selectedService = useMemo(
    () => services.find((s) => s.id === selectedServiceId) ?? null,
    [services, selectedServiceId]
  );

  const selectedBarber = useMemo(
    () => barbers.find((b) => b.id === selectedBarberId) ?? null,
    [barbers, selectedBarberId]
  );

  const eligibleBarbers = useMemo(() => {
    if (!selectedService) return barbers;
    return barbers.filter((b) => b.serviceIds.includes(selectedService.id));
  }, [barbers, selectedService]);

  const filteredServices = useMemo(() => {
    if (activeCat === "all") return services;
    return services.filter((s) => s.categorySlug === activeCat);
  }, [activeCat, services]);

  useEffect(() => {
    const upcoming = getUpcomingDemoDates(selectedBarber, 10);
    setDates(upcoming);
    if (!selectedDate) {
      const firstWorking = upcoming.find((d) => !d.isDayOff) ?? upcoming[0];
      if (firstWorking) setSelectedDate(firstWorking.date);
    }
    if (!rescheduleDate && upcoming[0]) {
      setRescheduleDate(upcoming[0].date);
    }
  }, [selectedBarber, selectedDate, rescheduleDate]);

  const loadSlots = useCallback(async () => {
    if (!selectedBarber || !selectedService || !selectedDate) return;
    setSlotsLoading(true);
    setSlotsReason(null);
    try {
      const qs = new URLSearchParams({
        barberId: selectedBarber.id,
        serviceId: selectedService.id,
        date: selectedDate,
      });
      const res = await fetch(`/api/slots?${qs.toString()}`, {
        cache: "no-store",
      });
      const data = (await res.json()) as {
        available: boolean;
        reasonText: string | null;
        slots: Array<{ time: string }>;
      };
      setSlots(data.slots ?? []);
      setSlotsReason(data.available ? null : data.reasonText);
    } catch {
      setSlots([]);
      setSlotsReason("Ошибка загрузки слотов");
    } finally {
      setSlotsLoading(false);
    }
  }, [selectedBarber, selectedService, selectedDate]);

  useEffect(() => {
    if (step === 3) void loadSlots();
  }, [step, loadSlots]);

  const loadMyBookings = useCallback(async () => {
    if (!initData) return;
    setMyLoading(true);
    try {
      const res = await fetch("/api/tg/bookings", {
        headers: { "X-Telegram-Init-Data": initData },
        cache: "no-store",
      });
      const data = (await res.json()) as { bookings?: MyBookingRow[] };
      if (res.ok) setMyBookings(data.bookings ?? []);
    } finally {
      setMyLoading(false);
    }
  }, [initData]);

  useEffect(() => {
    if (tab === "my" && initData) {
      void loadMyBookings();
    }
  }, [tab, initData, loadMyBookings]);

  useEffect(() => {
    if (!rescheduleTarget || !rescheduleDate) return;
    const qs = new URLSearchParams({
      barberId: rescheduleTarget.barber.id,
      serviceId: rescheduleTarget.service.id,
      date: rescheduleDate,
    });
    fetch(`/api/slots?${qs.toString()}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { slots?: Array<{ time: string }> }) =>
        setRescheduleSlots(d.slots ?? [])
      )
      .catch(() => setRescheduleSlots([]));
  }, [rescheduleTarget, rescheduleDate]);

  const handleBook = async () => {
    if (!selectedService || !selectedBarber || !selectedDate || !selectedTime) {
      return;
    }
    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (initData) {
        headers["X-Telegram-Init-Data"] = initData;
      }

      const res = await fetch("/api/bookings", {
        method: "POST",
        headers,
        body: JSON.stringify({
          barberId: selectedBarber.id,
          serviceId: selectedService.id,
          date: selectedDate,
          time: selectedTime,
          clientName: userName.trim() || "Гость Telegram",
          clientPhone: phone.trim() || undefined,
          source: initData ? "TELEGRAM_MINI_APP" : "WEB",
        }),
      });

      const data = (await res.json()) as {
        error?: string;
        availableSlots?: string[];
      };

      if (res.status === 409) {
        setError(data.error || "Слот уже занят. Выберите другое время.");
        if (Array.isArray(data.availableSlots)) {
          setSlots(data.availableSlots.map((t) => ({ time: t })));
        }
        setSelectedTime("");
        setStep(3);
        return;
      }

      if (!res.ok) {
        setError(data.error || "Не удалось оформить запись");
        return;
      }

      setSuccessMsg(
        `Вы записаны: ${selectedService.name} к ${selectedBarber.name} на ${formatDateRuLong(
          selectedDate
        )}, ${selectedTime}!`
      );
      setStep(1);
      setSelectedTime("");
      if (initData) void loadMyBookings();
    } catch {
      setError("Ошибка сети. Попробуйте ещё раз.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelMy = async (bookingId: string) => {
    if (!initData) return;
    setError(null);
    const res = await fetch(`/api/bookings/${bookingId}/cancel`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Telegram-Init-Data": initData,
      },
      body: JSON.stringify({ reason: "Отменено в Telegram Mini App" }),
    });
    if (!res.ok) {
      setError("Не удалось отменить запись");
      return;
    }
    await loadMyBookings();
  };

  const handleRescheduleConfirm = async (newTime: string) => {
    if (!rescheduleTarget || !initData) return;
    setError(null);
    const res = await fetch(`/api/bookings/${rescheduleTarget.id}/reschedule`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Telegram-Init-Data": initData,
      },
      body: JSON.stringify({ date: rescheduleDate, time: newTime }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(data.error || "Не удалось перенести запись");
      return;
    }
    setRescheduleTarget(null);
    await loadMyBookings();
  };

  return (
    <div className="mx-auto min-h-screen max-w-lg px-4 pb-12 pt-5">
      {/* Compact Header */}
      <header className="mb-5 flex items-center justify-between border-b border-white/[0.1] pb-4">
        <div>
          <p className="font-mono-tech text-[10px] uppercase tracking-[0.2em] text-[#C8A26A]">
            NOIR ATELIER
          </p>
          <h1 className="font-editorial text-2xl">
            {userName ? `Привет, ${userName}` : "Онлайн-запись"}
          </h1>
        </div>
        <span className="font-mono-tech text-[10px] uppercase tracking-[0.14em] opacity-60">
          Ташкент
        </span>
      </header>

      {authReady && !initData && (
        <div className="mb-4 flex items-start gap-2 border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-100">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#C8A26A]" />
          <span>
            Режим предпросмотра вне Telegram. Для авторизации и раздела «Мои
            записи» откройте Mini App через бота.
          </span>
        </div>
      )}

      {/* Tabs */}
      <div className="mb-5 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => {
            setTab("book");
            setSuccessMsg(null);
          }}
          className={`flex items-center justify-center gap-1.5 border py-2.5 text-xs uppercase tracking-[0.14em] ${
            tab === "book"
              ? "border-[#C8A26A] bg-[#C8A26A] font-semibold text-[#09090B]"
              : "border-white/[0.12] bg-[#111114]/80 opacity-80"
          }`}
        >
          <Scissors className="h-3.5 w-3.5" />
          Записаться
        </button>
        <button
          type="button"
          onClick={() => setTab("my")}
          className={`flex items-center justify-center gap-1.5 border py-2.5 text-xs uppercase tracking-[0.14em] ${
            tab === "my"
              ? "border-[#C8A26A] bg-[#C8A26A] font-semibold text-[#09090B]"
              : "border-white/[0.12] bg-[#111114]/80 opacity-80"
          }`}
        >
          <Calendar className="h-3.5 w-3.5" />
          Мои записи
        </button>
      </div>

      {error && (
        <div className="mb-4 border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-200">
          {error}
        </div>
      )}

      {successMsg && (
        <div className="mb-4 flex items-start gap-2 border border-emerald-500/40 bg-emerald-500/10 p-4 text-xs text-emerald-100">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
          <span>{successMsg}</span>
        </div>
      )}

      {tab === "book" ? (
        <div className="space-y-4">
          {/* Step 1: Service */}
          {step === 1 && (
            <>
              <div className="flex gap-2 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setActiveCat("all")}
                  className={`shrink-0 border px-3 py-1.5 text-[11px] uppercase ${
                    activeCat === "all"
                      ? "border-[#C8A26A] bg-[#C8A26A]/20 text-[#C8A26A]"
                      : "border-white/[0.1] opacity-70"
                  }`}
                >
                  Все
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCat(cat.slug)}
                    className={`shrink-0 border px-3 py-1.5 text-[11px] uppercase ${
                      activeCat === cat.slug
                        ? "border-[#C8A26A] bg-[#C8A26A]/20 text-[#C8A26A]"
                        : "border-white/[0.1] opacity-70"
                    }`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>

              <div className="space-y-2.5">
                {filteredServices.map((srv) => (
                  <button
                    key={srv.id}
                    type="button"
                    onClick={() => {
                      setSelectedServiceId(srv.id);
                      setError(null);
                      setStep(2);
                    }}
                    className="flex w-full items-center justify-between gap-3 border border-white/[0.1] bg-[#111114]/90 p-4 text-left transition-colors hover:border-[#C8A26A]"
                  >
                    <div>
                      <p className="font-editorial text-xl">{srv.name}</p>
                      <p className="mt-1 flex items-center gap-1 font-mono-tech text-[11px] opacity-65">
                        <Clock className="h-3 w-3 text-[#C8A26A]" />
                        {formatDuration(srv.durationMin)}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono-tech text-xs text-[#C8A26A]">
                      {formatUzs(srv.priceUzs)}
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}

          {/* Step 2: Barber */}
          {step === 2 && selectedService && (
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex items-center gap-1 text-xs uppercase opacity-70"
              >
                <ArrowLeft className="h-3.5 w-3.5" />К услугам
              </button>

              <p className="font-editorial text-2xl">Выберите мастера</p>

              <div className="space-y-2.5">
                {eligibleBarbers.map((b) => {
                  const terms = getBarberServiceTerms(b, selectedService);
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => {
                        setSelectedBarberId(b.id);
                        setSelectedTime("");
                        setStep(3);
                      }}
                      className="flex w-full items-center justify-between gap-3 border border-white/[0.1] bg-[#111114]/90 p-4 text-left hover:border-[#C8A26A]"
                    >
                      <div className="flex items-center gap-3">
                        <User className="h-5 w-5 text-[#C8A26A]" />
                        <div>
                          <p className="font-medium">{b.name}</p>
                          <p className="font-mono-tech text-[10px] uppercase text-[#C8A26A]">
                            {b.grade} · {b.nextSlotLabel}
                          </p>
                        </div>
                      </div>
                      <span className="font-mono-tech text-xs">
                        {formatUzs(terms.priceUzs)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Step 3: Date & Slots */}
          {step === 3 && selectedService && selectedBarber && (
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-1 text-xs uppercase opacity-70"
              >
                <ArrowLeft className="h-3.5 w-3.5" />К мастерам
              </button>

              <div className="flex gap-2 overflow-x-auto pb-1">
                {dates.map((d) => (
                  <button
                    key={d.date}
                    type="button"
                    onClick={() => setSelectedDate(d.date)}
                    className={`flex w-16 shrink-0 flex-col items-center border py-2.5 text-center ${
                      selectedDate === d.date
                        ? "border-[#C8A26A] bg-[#C8A26A] text-[#09090B]"
                        : "border-white/[0.1] bg-[#111114]/90"
                    }`}
                  >
                    <span className="font-mono-tech text-[10px] uppercase">
                      {d.isToday ? "Сег" : d.weekdayShort}
                    </span>
                    <span className="font-mono-tech text-base font-medium">
                      {d.dayNum}
                    </span>
                  </button>
                ))}
              </div>

              <div className="border border-white/[0.1] bg-[#111114]/90 p-4">
                {slotsLoading ? (
                  <div className="flex justify-center py-6">
                    <Loader2 className="h-5 w-5 animate-spin text-[#C8A26A]" />
                  </div>
                ) : slotsReason ? (
                  <p className="text-xs opacity-80">{slotsReason}</p>
                ) : slots.length === 0 ? (
                  <p className="text-xs opacity-80">
                    Свободных слотов на этот день нет.
                  </p>
                ) : (
                  <div className="grid grid-cols-4 gap-2">
                    {slots.map((s) => (
                      <button
                        key={s.time}
                        type="button"
                        onClick={() => {
                          setSelectedTime(s.time);
                          setStep(4);
                        }}
                        className="border border-white/[0.12] py-2 font-mono-tech text-xs hover:border-[#C8A26A] hover:bg-[#C8A26A] hover:text-[#09090B]"
                      >
                        {s.time}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Step 4: Confirm */}
          {step === 4 && selectedService && selectedBarber && (
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => setStep(3)}
                className="inline-flex items-center gap-1 text-xs uppercase opacity-70"
              >
                <ArrowLeft className="h-3.5 w-3.5" />К выбору времени
              </button>

              <div className="space-y-2 border border-white/[0.1] bg-[#111114]/90 p-4 text-sm">
                <p className="font-editorial text-2xl">{selectedService.name}</p>
                <p>
                  Мастер: <strong>{selectedBarber.name}</strong>
                </p>
                <p className="font-mono-tech text-xs text-[#C8A26A]">
                  {formatDateRuLong(selectedDate)} · {selectedTime} (Ташкент)
                </p>
                <p className="font-mono-tech text-base">
                  {formatUzs(
                    getBarberServiceTerms(selectedBarber, selectedService)
                      .priceUzs
                  )}
                </p>
              </div>

              <div className="space-y-3">
                <input
                  value={userName}
                  onChange={(e) => setUserName(e.target.value)}
                  placeholder="Ваше имя"
                  className="w-full border border-white/[0.12] bg-[#111114] px-3.5 py-3 text-sm focus:border-[#C8A26A] focus:outline-none"
                />
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+998 90 123 45 67 (для связи)"
                  className="w-full border border-white/[0.12] bg-[#111114] px-3.5 py-3 font-mono-tech text-sm focus:border-[#C8A26A] focus:outline-none"
                />
              </div>

              <button
                type="button"
                disabled={submitting}
                onClick={handleBook}
                className="flex w-full items-center justify-center gap-2 bg-[#C8A26A] py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#09090B] disabled:opacity-60"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Подтвердить запись
              </button>
            </div>
          )}
        </div>
      ) : (
        /* My Bookings Tab */
        <div className="space-y-3">
          {!initData ? (
            <p className="border border-white/[0.1] bg-[#111114]/90 p-5 text-xs opacity-75">
              Откройте это приложение внутри Telegram-бота, чтобы просматривать,
              переносить и отменять свои записи.
            </p>
          ) : myLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-5 w-5 animate-spin text-[#C8A26A]" />
            </div>
          ) : myBookings.length === 0 ? (
            <p className="border border-white/[0.1] bg-[#111114]/90 p-5 text-xs opacity-75">
              У вас пока нет записей.
            </p>
          ) : (
            myBookings.map((bk) => {
              const active =
                bk.status === "PENDING" || bk.status === "CONFIRMED";
              return (
                <div
                  key={bk.id}
                  className="space-y-2 border border-white/[0.1] bg-[#111114]/90 p-4 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tech text-sm text-[#C8A26A]">
                      {bk.date} · {bk.time}
                    </span>
                    <span className="border border-white/[0.14] px-2 py-0.5 font-mono-tech text-[10px] uppercase">
                      {STATUS_LABELS[bk.status] ?? bk.status}
                    </span>
                  </div>
                  <p className="font-editorial text-xl">{bk.service.name}</p>
                  <p className="opacity-75">
                    {bk.barber.name} · {formatUzs(bk.priceUzs)}
                  </p>

                  {active && (
                    <div className="flex gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          setRescheduleTarget(bk);
                          setRescheduleDate(bk.date);
                        }}
                        className="flex-1 border border-[#C8A26A]/50 py-2 text-[10px] uppercase text-[#C8A26A]"
                      >
                        Перенести
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCancelMy(bk.id)}
                        className="flex-1 border border-red-500/40 py-2 text-[10px] uppercase text-red-300"
                      >
                        Отменить
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}

          {rescheduleTarget && (
            <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-4">
              <div className="w-full max-w-lg space-y-3 border border-white/[0.14] bg-[#111114] p-5">
                <div className="flex items-center justify-between">
                  <p className="font-editorial text-2xl">Выберите новое время</p>
                  <button
                    type="button"
                    onClick={() => setRescheduleTarget(null)}
                    className="text-xs uppercase opacity-70"
                  >
                    Закрыть
                  </button>
                </div>
                <input
                  type="date"
                  value={rescheduleDate}
                  onChange={(e) => setRescheduleDate(e.target.value)}
                  className="w-full border border-white/[0.12] bg-[#09090B] px-3 py-2 font-mono-tech text-xs"
                />
                <div className="grid grid-cols-4 gap-2">
                  {rescheduleSlots.map((s) => (
                    <button
                      key={s.time}
                      type="button"
                      onClick={() => handleRescheduleConfirm(s.time)}
                      className="border border-white/[0.14] py-2 font-mono-tech text-xs hover:bg-[#C8A26A] hover:text-[#09090B]"
                    >
                      {s.time}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
