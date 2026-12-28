"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, CalendarOff, Clock } from "lucide-react";
import type { BarberItem } from "@/lib/mock-data";
import { getUpcomingDemoDates, type DemoDateOption } from "@/lib/demo-slots";

interface ApiSlotsResponse {
  date: string;
  available: boolean;
  reasonCode: string | null;
  reasonText: string | null;
  durationMin: number;
  priceUzs: number;
  slots: Array<{ time: string; endTime: string }>;
}

interface BarberSlotsWidgetProps {
  barber: BarberItem;
  defaultServiceId?: string;
}

export function BarberSlotsWidget({
  barber,
  defaultServiceId,
}: BarberSlotsWidgetProps) {
  const serviceId = defaultServiceId ?? barber.serviceIds[0] ?? "";
  const [dates, setDates] = useState<DemoDateOption[] | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [data, setData] = useState<ApiSlotsResponse | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    const upcoming = getUpcomingDemoDates(barber, 7);
    setDates(upcoming);
    const firstWorking = upcoming.find((d) => !d.isDayOff) ?? upcoming[0];
    setSelectedDate(firstWorking?.date ?? "");
  }, [barber]);

  useEffect(() => {
    if (!selectedDate || !serviceId) return;

    const controller = new AbortController();
    setLoading(true);
    setErrorText(null);

    const params = new URLSearchParams({
      barberId: barber.id,
      serviceId,
      date: selectedDate,
    });

    fetch(`/api/slots?${params.toString()}`, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async (res) => {
        const json = (await res.json()) as ApiSlotsResponse & { error?: string };
        if (!res.ok) {
          throw new Error(json.error || "Не удалось загрузить слоты");
        }
        setData(json);
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === "AbortError") return;
        setErrorText(
          err instanceof Error ? err.message : "Ошибка загрузки расписания"
        );
        setData(null);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [barber.id, serviceId, selectedDate]);

  const nextWorkingDate =
    dates?.find((d) => !d.isDayOff && d.date !== selectedDate) ?? null;

  return (
    <div className="border border-white/[0.08] bg-[#111114] p-6 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="font-mono-tech text-[10px] uppercase tracking-[0.2em] text-[#C8A26A]">
            Живое расписание · Ташкент
          </span>
          <h3 className="mt-1.5 font-editorial text-2xl text-[#F4F1EA] sm:text-3xl">
            Выберите удобное окно
          </h3>
        </div>
        <span className="inline-flex items-center gap-1.5 font-mono-tech text-[11px] uppercase tracking-[0.12em] text-[#9B9BA4]">
          <Clock className="h-3.5 w-3.5 text-[#C8A26A]" />
          Нажмите на время для записи
        </span>
      </div>

      {/* Date Selector */}
      <div className="mt-7 grid grid-cols-4 gap-2 sm:grid-cols-7">
        {!dates
          ? Array.from({ length: 7 }).map((_, idx) => (
              <div
                key={idx}
                className="h-[74px] animate-pulse border border-white/[0.06] bg-[#18181B]/70"
              />
            ))
          : dates.map((item) => {
              const isSelected = item.date === selectedDate;
              return (
                <button
                  key={item.date}
                  type="button"
                  onClick={() => setSelectedDate(item.date)}
                  className={`flex flex-col items-center justify-center border px-2 py-3 text-center transition-colors duration-300 ${
                    isSelected
                      ? "border-[#C8A26A] bg-[#C8A26A] text-[#09090B]"
                      : item.isDayOff
                      ? "border-white/[0.05] bg-[#09090B]/50 text-[#9B9BA4]/55 hover:border-white/[0.15]"
                      : "border-white/[0.1] bg-[#18181B]/60 text-[#F4F1EA] hover:border-[#C8A26A]/55"
                  }`}
                >
                  <span
                    className={`font-mono-tech text-[10px] uppercase tracking-[0.1em] ${
                      isSelected ? "text-[#09090B]/75" : "text-[#9B9BA4]"
                    }`}
                  >
                    {item.isToday ? "Сегодня" : item.weekdayShort}
                  </span>
                  <span className="mt-1 font-mono-tech text-base font-medium">
                    {item.dayNum}
                  </span>
                  <span
                    className={`text-[10px] ${
                      isSelected
                        ? "text-[#09090B]/75"
                        : item.isDayOff
                        ? "text-[#9B9BA4]/55"
                        : "text-[#9B9BA4]"
                    }`}
                  >
                    {item.isDayOff ? "вых." : item.monthShort}
                  </span>
                </button>
              );
            })}
      </div>

      {/* Slots Area */}
      <div className="hairline-t mt-7 pt-6">
        {!serviceId ? (
          <div className="border border-white/[0.08] bg-[#09090B]/60 p-5 text-sm text-[#9B9BA4]">
            У мастера пока не привязаны услуги.
          </div>
        ) : loading || (!data && !errorText) ? (
          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
            {Array.from({ length: 12 }).map((_, idx) => (
              <div
                key={idx}
                className="h-11 animate-pulse border border-white/[0.06] bg-[#18181B]/70"
              />
            ))}
          </div>
        ) : errorText ? (
          <div className="border border-red-500/30 bg-red-500/10 p-5 text-sm text-red-200">
            {errorText}
          </div>
        ) : data && !data.available && data.reasonCode ? (
          <div className="flex flex-col items-start justify-between gap-4 border border-white/[0.08] bg-[#09090B]/60 p-5 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <CalendarOff className="mt-0.5 h-5 w-5 shrink-0 text-[#C8A26A]" />
              <div>
                <p className="text-sm font-medium text-[#F4F1EA]">
                  {data.reasonText || "У мастера выходной в этот день"}
                </p>
                <p className="mt-1 text-xs text-[#9B9BA4]">
                  Выберите другой день в календаре выше или перейдите на
                  ближайшую рабочую дату.
                </p>
              </div>
            </div>
            {nextWorkingDate && (
              <button
                type="button"
                onClick={() => setSelectedDate(nextWorkingDate.date)}
                className="shrink-0 border border-[#C8A26A]/60 px-4 py-2 text-[11px] uppercase tracking-[0.14em] text-[#C8A26A] transition-colors hover:bg-[#C8A26A] hover:text-[#09090B]"
              >
                {nextWorkingDate.fullLabel}
              </button>
            )}
          </div>
        ) : !data || data.slots.length === 0 ? (
          <div className="border border-white/[0.08] bg-[#09090B]/60 p-5 text-sm text-[#9B9BA4]">
            На выбранную дату свободных окон не осталось. Попробуйте следующий
            день.
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5 md:grid-cols-6">
            {data.slots.map((slot) => (
              <Link
                key={slot.time}
                href={`/booking?barber=${barber.slug}&date=${selectedDate}&time=${slot.time}`}
                className="group flex items-center justify-center gap-1 border border-white/[0.12] bg-[#18181B]/60 py-2.5 font-mono-tech text-xs text-[#F4F1EA] transition-all duration-300 hover:border-[#C8A26A] hover:bg-[#C8A26A] hover:text-[#09090B]"
              >
                {slot.time}
                <ArrowUpRight className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-100" />
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
