"use client";

import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  CalendarCheck2,
  Percent,
  Repeat,
  Star,
  TrendingUp,
} from "lucide-react";
import type { BarberPersonalStatsResult } from "@/lib/analytics/barber";
import { formatUzs } from "@/lib/format";
import { addDaysToDateStr, getTashkentTodayStr } from "@/lib/time";

type PeriodPreset = "week" | "month" | "quarter";

export function BarberStatsView() {
  const [preset, setPreset] = useState<PeriodPreset>("month");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [stats, setStats] = useState<BarberPersonalStatsResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const today = getTashkentTodayStr();
    setTo(today);
    setFrom(addDaysToDateStr(today, -29));
  }, []);

  const applyPreset = (next: PeriodPreset) => {
    setPreset(next);
    const today = getTashkentTodayStr();
    setTo(today);
    if (next === "week") setFrom(addDaysToDateStr(today, -6));
    else if (next === "month") setFrom(addDaysToDateStr(today, -29));
    else setFrom(addDaysToDateStr(today, -89));
  };

  useEffect(() => {
    if (!from || !to) return;
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    fetch(`/api/barber/stats?from=${from}&to=${to}`, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async (res) => {
        const json = (await res.json()) as {
          stats?: BarberPersonalStatsResult;
          error?: string;
        };
        if (!res.ok || !json.stats) {
          throw new Error(json.error || "Ошибка загрузки статистики");
        }
        setStats(json.stats);
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Ошибка сети");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [from, to]);

  const s = stats?.summary;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono-tech text-[11px] uppercase tracking-[0.2em] text-[#C8A26A]">
            Личные показатели
          </p>
          <h1 className="mt-2 font-editorial text-4xl text-[#F4F1EA]">
            Моя статистика и отзывы
          </h1>
        </div>

        <div className="flex gap-2">
          {(
            [
              { id: "week", label: "7 дней" },
              { id: "month", label: "30 дней" },
              { id: "quarter", label: "90 дней" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => applyPreset(item.id)}
              className={`border px-3.5 py-2 text-[11px] uppercase tracking-[0.14em] ${
                preset === item.id
                  ? "border-[#C8A26A] bg-[#C8A26A] font-semibold text-[#09090B]"
                  : "border-white/[0.12] bg-[#111114] text-[#9B9BA4]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="border border-red-500/40 bg-red-500/10 p-4 text-xs text-red-200">
          {error}
        </div>
      )}

      {loading && !stats ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="h-28 animate-pulse border border-white/[0.06] bg-[#111114]"
            />
          ))}
        </div>
      ) : s && stats ? (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <div className="border border-white/[0.08] bg-[#111114] p-5">
              <div className="flex items-center justify-between text-[#9B9BA4]">
                <span className="font-mono-tech text-[10px] uppercase">Записи</span>
                <CalendarCheck2 className="h-4 w-4 text-[#C8A26A]" />
              </div>
              <p className="mt-3 font-editorial text-4xl text-[#F4F1EA]">
                {s.totalBookings}
              </p>
              <p className="mt-1 font-mono-tech text-[10px] text-[#9B9BA4]">
                Заверш.: {s.completedCount} · План: {s.confirmedCount}
              </p>
            </div>

            <div className="border border-white/[0.08] bg-[#111114] p-5">
              <div className="flex items-center justify-between text-[#9B9BA4]">
                <span className="font-mono-tech text-[10px] uppercase">Выручка</span>
                <TrendingUp className="h-4 w-4 text-[#C8A26A]" />
              </div>
              <p className="mt-3 font-mono-tech text-xl text-[#C8A26A]">
                {formatUzs(s.actualRevenueUzs)}
              </p>
              <p className="mt-1 font-mono-tech text-[10px] text-[#9B9BA4]">
                Прогноз: {formatUzs(s.projectedRevenueUzs)}
              </p>
            </div>

            <div className="border border-white/[0.08] bg-[#111114] p-5">
              <div className="flex items-center justify-between text-[#9B9BA4]">
                <span className="font-mono-tech text-[10px] uppercase">Рейтинг</span>
                <Star className="h-4 w-4 fill-[#C8A26A] text-[#C8A26A]" />
              </div>
              <p className="mt-3 font-editorial text-4xl text-[#F4F1EA]">
                {s.averageRating.toFixed(2)}
              </p>
              <p className="mt-1 font-mono-tech text-[10px] text-[#9B9BA4]">
                Отзывов: {s.totalReviewsCount}
              </p>
            </div>

            <div className="border border-white/[0.08] bg-[#111114] p-5">
              <div className="flex items-center justify-between text-[#9B9BA4]">
                <span className="font-mono-tech text-[10px] uppercase">
                  Возвращаемость
                </span>
                <Repeat className="h-4 w-4 text-[#C8A26A]" />
              </div>
              <p className="mt-3 font-editorial text-4xl text-[#F4F1EA]">
                {s.retentionRatePct}%
              </p>
              <p className="mt-1 font-mono-tech text-[10px] text-[#9B9BA4]">
                {s.returningClientsCount} из {s.uniqueClientsCount} гостей
              </p>
            </div>

            <div className="border border-white/[0.08] bg-[#111114] p-5">
              <div className="flex items-center justify-between text-[#9B9BA4]">
                <span className="font-mono-tech text-[10px] uppercase">
                  Загрузка
                </span>
                <Percent className="h-4 w-4 text-[#C8A26A]" />
              </div>
              <p className="mt-3 font-editorial text-4xl text-[#F4F1EA]">
                {s.utilizationPct}%
              </p>
              <p className="mt-1 font-mono-tech text-[10px] text-[#9B9BA4]">
                От рабочего времени
              </p>
            </div>
          </div>

          {/* Revenue Chart */}
          <div className="border border-white/[0.08] bg-[#111114] p-6">
            <h2 className="mb-5 font-editorial text-2xl text-[#F4F1EA]">
              Моя выручка по дням
            </h2>
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.dailySeries}>
                  <CartesianGrid
                    stroke="rgba(255,255,255,0.06)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="label"
                    stroke="#9B9BA4"
                    fontSize={11}
                    tickLine={false}
                  />
                  <YAxis
                    stroke="#9B9BA4"
                    fontSize={11}
                    tickLine={false}
                    tickFormatter={(v) =>
                      `${Math.round(Number(v ?? 0) / 1000)}k`
                    }
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#09090B",
                      border: "1px solid rgba(255,255,255,0.12)",
                      color: "#F4F1EA",
                      fontSize: "12px",
                    }}
                    formatter={(value, name) => [
                      formatUzs(Number(value ?? 0)),
                      name === "actualRevenueUzs" ? "Факт" : "Прогноз",
                    ]}
                  />
                  <Bar
                    dataKey="actualRevenueUzs"
                    stackId="rev"
                    fill="#C8A26A"
                  />
                  <Bar
                    dataKey="projectedRevenueUzs"
                    stackId="rev"
                    fill="rgba(244,241,234,0.3)"
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Reviews */}
          <div className="border border-white/[0.08] bg-[#111114] p-6">
            <h2 className="mb-5 font-editorial text-2xl text-[#F4F1EA]">
              Отзывы клиентов ({stats.reviews.length})
            </h2>
            {stats.reviews.length === 0 ? (
              <p className="text-sm text-[#9B9BA4]">
                Отзывов пока нет.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {stats.reviews.map((rev) => (
                  <article
                    key={rev.id}
                    className="border border-white/[0.08] bg-[#09090B] p-5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-0.5">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className={`h-3.5 w-3.5 ${
                              i < rev.rating
                                ? "fill-[#C8A26A] text-[#C8A26A]"
                                : "text-[#9B9BA4]/30"
                            }`}
                          />
                        ))}
                      </div>
                      <span className="font-mono-tech text-[10px] text-[#9B9BA4]">
                        {rev.dateLabel}
                      </span>
                    </div>
                    <p className="mt-3 font-editorial text-xl text-[#F4F1EA]">
                      «{rev.comment || "Оценка без текста"}»
                    </p>
                    <p className="mt-3 font-mono-tech text-[11px] text-[#9B9BA4]">
                      {rev.clientName} · {rev.serviceName}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
