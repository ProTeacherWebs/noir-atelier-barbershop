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
  TrendingUp,
  UserX,
  XCircle,
} from "lucide-react";
import type { AdminAnalyticsResult } from "@/lib/analytics/admin";
import { formatUzs } from "@/lib/format";
import { addDaysToDateStr, getTashkentTodayStr } from "@/lib/time";

interface BarberOption {
  id: string;
  name: string;
  grade: string;
}

type PeriodPreset = "day" | "week" | "month" | "custom";

function formatMinutesAsHours(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m > 0 ? `${h}ч ${m}м` : `${h}ч`;
}

function getHeatColor(count: number, maxCount: number): string {
  if (count <= 0 || maxCount <= 0) return "rgba(255,255,255,0.03)";
  const ratio = Math.min(1, count / maxCount);
  if (ratio <= 0.25) return "rgba(200,162,106,0.22)";
  if (ratio <= 0.5) return "rgba(200,162,106,0.44)";
  if (ratio <= 0.75) return "rgba(200,162,106,0.7)";
  return "rgba(200,162,106,0.95)";
}

export function AdminAnalyticsDashboard() {
  const [preset, setPreset] = useState<PeriodPreset>("month");
  const [from, setFrom] = useState<string>("");
  const [to, setTo] = useState<string>("");
  const [barberId, setBarberId] = useState<string>("");

  const [barbers, setBarbers] = useState<BarberOption[]>([]);
  const [analytics, setAnalytics] = useState<AdminAnalyticsResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const today = getTashkentTodayStr();
    setTo(today);
    setFrom(addDaysToDateStr(today, -29));
  }, []);

  const applyPreset = (nextPreset: PeriodPreset) => {
    setPreset(nextPreset);
    const today = getTashkentTodayStr();
    if (nextPreset === "day") {
      setFrom(today);
      setTo(today);
    } else if (nextPreset === "week") {
      setFrom(addDaysToDateStr(today, -6));
      setTo(today);
    } else if (nextPreset === "month") {
      setFrom(addDaysToDateStr(today, -29));
      setTo(today);
    }
  };

  useEffect(() => {
    if (!from || !to) return;
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    const qs = new URLSearchParams({ from, to });
    if (barberId) qs.set("barberId", barberId);

    fetch(`/api/admin/analytics?${qs.toString()}`, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async (res) => {
        const json = (await res.json()) as {
          error?: string;
          analytics?: AdminAnalyticsResult;
          barbers?: BarberOption[];
        };
        if (!res.ok || !json.analytics) {
          throw new Error(json.error || "Ошибка загрузки аналитики");
        }
        setAnalytics(json.analytics);
        if (json.barbers) setBarbers(json.barbers);
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Ошибка сети");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [from, to, barberId]);

  const summary = analytics?.summary;

  return (
    <div className="space-y-8">
      {/* Filters Bar */}
      <div className="flex flex-col gap-4 border border-white/[0.08] bg-[#111114] p-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: "day", label: "День" },
              { id: "week", label: "Неделя" },
              { id: "month", label: "Месяц" },
              { id: "custom", label: "Произвольный" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => applyPreset(item.id)}
              className={`border px-3.5 py-2 text-[11px] uppercase tracking-[0.14em] transition-colors ${
                preset === item.id
                  ? "border-[#C8A26A] bg-[#C8A26A] font-semibold text-[#09090B]"
                  : "border-white/[0.1] bg-[#09090B] text-[#9B9BA4] hover:text-[#F4F1EA]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {preset === "custom" && (
            <>
              <input
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="border border-white/[0.12] bg-[#09090B] px-3 py-2 font-mono-tech text-xs text-[#F4F1EA] focus:border-[#C8A26A] focus:outline-none"
              />
              <span className="text-xs text-[#9B9BA4]">—</span>
              <input
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="border border-white/[0.12] bg-[#09090B] px-3 py-2 font-mono-tech text-xs text-[#F4F1EA] focus:border-[#C8A26A] focus:outline-none"
              />
            </>
          )}

          <select
            value={barberId}
            onChange={(e) => setBarberId(e.target.value)}
            className="border border-white/[0.12] bg-[#09090B] px-3 py-2 text-xs text-[#F4F1EA] focus:border-[#C8A26A] focus:outline-none"
          >
            <option value="">Все мастера</option>
            {barbers.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} ({b.grade})
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-200">
          {error}
        </div>
      )}

      {loading && !analytics ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div
              key={idx}
              className="h-28 animate-pulse border border-white/[0.06] bg-[#111114]"
            />
          ))}
        </div>
      ) : summary && analytics ? (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="border border-white/[0.08] bg-[#111114] p-5">
              <div className="flex items-center justify-between text-[#9B9BA4]">
                <span className="font-mono-tech text-[10px] uppercase tracking-[0.16em]">
                  Всего записей
                </span>
                <CalendarCheck2 className="h-4 w-4 text-[#C8A26A]" />
              </div>
              <p className="mt-3 font-editorial text-4xl text-[#F4F1EA]">
                {summary.totalBookings}
              </p>
              <p className="mt-1 font-mono-tech text-[11px] text-[#9B9BA4]">
                Завершено: {summary.completedCount} · Подтв.:{" "}
                {summary.confirmedCount}
              </p>
            </div>

            <div className="border border-white/[0.08] bg-[#111114] p-5">
              <div className="flex items-center justify-between text-[#9B9BA4]">
                <span className="font-mono-tech text-[10px] uppercase tracking-[0.16em]">
                  Выручка (факт)
                </span>
                <TrendingUp className="h-4 w-4 text-[#C8A26A]" />
              </div>
              <p className="mt-3 font-mono-tech text-2xl text-[#C8A26A]">
                {formatUzs(summary.actualRevenueUzs)}
              </p>
              <p className="mt-1 font-mono-tech text-[11px] text-[#9B9BA4]">
                Прогноз: {formatUzs(summary.projectedRevenueUzs)}
              </p>
            </div>

            <div className="border border-white/[0.08] bg-[#111114] p-5">
              <div className="flex items-center justify-between text-[#9B9BA4]">
                <span className="font-mono-tech text-[10px] uppercase tracking-[0.16em]">
                  Загрузка мастеров
                </span>
                <Percent className="h-4 w-4 text-[#C8A26A]" />
              </div>
              <p className="mt-3 font-editorial text-4xl text-[#F4F1EA]">
                {summary.averageUtilizationPct}%
              </p>
              <p className="mt-1 font-mono-tech text-[11px] text-[#9B9BA4]">
                От реального рабочего времени
              </p>
            </div>

            <div className="border border-white/[0.08] bg-[#111114] p-5">
              <div className="flex items-center justify-between text-[#9B9BA4]">
                <span className="font-mono-tech text-[10px] uppercase tracking-[0.16em]">
                  Возвращаемость
                </span>
                <Repeat className="h-4 w-4 text-[#C8A26A]" />
              </div>
              <p className="mt-3 font-editorial text-4xl text-[#F4F1EA]">
                {summary.retentionRatePct}%
              </p>
              <p className="mt-1 font-mono-tech text-[11px] text-[#9B9BA4]">
                {summary.returningClientsCount} из {summary.uniqueClientsCount}{" "}
                клиентов (≥ 2 визитов)
              </p>
            </div>

            <div className="border border-white/[0.08] bg-[#111114] p-5">
              <div className="flex items-center justify-between text-[#9B9BA4]">
                <span className="font-mono-tech text-[10px] uppercase tracking-[0.16em]">
                  Отмены
                </span>
                <XCircle className="h-4 w-4 text-red-400" />
              </div>
              <p className="mt-3 font-editorial text-4xl text-[#F4F1EA]">
                {summary.cancelledCount}
              </p>
              <p className="mt-1 font-mono-tech text-[11px] text-[#9B9BA4]">
                {summary.cancelRatePct}% от всех записей
              </p>
            </div>

            <div className="border border-white/[0.08] bg-[#111114] p-5">
              <div className="flex items-center justify-between text-[#9B9BA4]">
                <span className="font-mono-tech text-[10px] uppercase tracking-[0.16em]">
                  Неявки (no_show)
                </span>
                <UserX className="h-4 w-4 text-amber-400" />
              </div>
              <p className="mt-3 font-editorial text-4xl text-[#F4F1EA]">
                {summary.noShowCount}
              </p>
              <p className="mt-1 font-mono-tech text-[11px] text-[#9B9BA4]">
                {summary.noShowRatePct}% от всех записей
              </p>
            </div>

            <div className="border border-white/[0.08] bg-[#111114] p-5 sm:col-span-2">
              <span className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#9B9BA4]">
                Прогнозируемая выручка (CONFIRMED)
              </span>
              <p className="mt-3 font-mono-tech text-3xl text-[#F4F1EA]">
                {formatUzs(summary.projectedRevenueUzs)}
              </p>
              <p className="mt-1 text-xs text-[#9B9BA4]">
                Ожидают подтверждения/оплаты (PENDING): {summary.pendingCount}
              </p>
            </div>
          </div>

          {/* Revenue Chart (Recharts) */}
          <div className="border border-white/[0.08] bg-[#111114] p-6">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#C8A26A]">
                  Динамика выручки
                </p>
                <h2 className="mt-1 font-editorial text-2xl text-[#F4F1EA]">
                  Факт (COMPLETED) и прогноз (CONFIRMED) по дням
                </h2>
              </div>
            </div>

            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.dailySeries}>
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
                    radius={[0, 0, 0, 0]}
                  />
                  <Bar
                    dataKey="projectedRevenueUzs"
                    stackId="rev"
                    fill="rgba(244,241,234,0.35)"
                    radius={[2, 2, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Popular Services & Barber Utilization */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            {/* Popular Services */}
            <div className="border border-white/[0.08] bg-[#111114] p-6">
              <p className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#C8A26A]">
                Топ услуг
              </p>
              <h2 className="mb-5 mt-1 font-editorial text-2xl text-[#F4F1EA]">
                Популярные услуги
              </h2>

              {analytics.popularServices.length === 0 ? (
                <p className="text-sm text-[#9B9BA4]">
                  Нет завершённых или подтверждённых записей за период.
                </p>
              ) : (
                <div className="space-y-4">
                  {analytics.popularServices.map((srv) => {
                    const maxCount =
                      analytics.popularServices[0]?.count || 1;
                    const widthPct = Math.round((srv.count / maxCount) * 100);
                    return (
                      <div key={srv.serviceId} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-sm">
                          <span className="truncate text-[#F4F1EA]">
                            {srv.name}
                          </span>
                          <span className="shrink-0 font-mono-tech text-xs text-[#C8A26A]">
                            {srv.count} зап. · {formatUzs(srv.revenueUzs)}
                          </span>
                        </div>
                        <div className="h-1.5 w-full bg-white/[0.06]">
                          <div
                            className="h-full bg-[#C8A26A]"
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Barber Utilization */}
            <div className="border border-white/[0.08] bg-[#111114] p-6">
              <p className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#C8A26A]">
                Эффективность команды
              </p>
              <h2 className="mb-5 mt-1 font-editorial text-2xl text-[#F4F1EA]">
                Загрузка барберов
              </h2>

              <div className="space-y-4">
                {analytics.barberUtilization.map((item) => (
                  <div key={item.barberId} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <div className="min-w-0">
                        <span className="text-[#F4F1EA]">{item.name}</span>
                        <span className="ml-2 font-mono-tech text-[10px] uppercase text-[#9B9BA4]">
                          {item.grade}
                        </span>
                      </div>
                      <span className="shrink-0 font-mono-tech text-xs text-[#F4F1EA]">
                        <span className="text-[#C8A26A]">
                          {item.utilizationPct}%
                        </span>{" "}
                        ({formatMinutesAsHours(item.bookedMinutes)} /{" "}
                        {formatMinutesAsHours(item.availableWorkingMinutes)})
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-white/[0.06]">
                      <div
                        className="h-full bg-[#C8A26A]"
                        style={{
                          width: `${Math.min(100, item.utilizationPct)}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Heatmap: Mon..Sun × 09:00..22:00 */}
          <div className="border border-white/[0.08] bg-[#111114] p-6">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#C8A26A]">
                  Тепловая карта
                </p>
                <h2 className="mt-1 font-editorial text-2xl text-[#F4F1EA]">
                  Загрузка по дням недели и часам
                </h2>
              </div>
              <span className="font-mono-tech text-[11px] text-[#9B9BA4]">
                Макс. записей в ячейке: {analytics.heatmap.maxCount}
              </span>
            </div>

            <div className="overflow-x-auto">
              <div className="min-w-[680px] space-y-1.5">
                <div className="grid grid-cols-[44px_repeat(14,minmax(0,1fr))] gap-1.5 pb-1">
                  <span />
                  {analytics.heatmap.hours.map((h) => (
                    <span
                      key={h}
                      className="text-center font-mono-tech text-[10px] text-[#9B9BA4]"
                    >
                      {String(h).padStart(2, "0")}
                    </span>
                  ))}
                </div>

                {analytics.heatmap.days.map((day) => (
                  <div
                    key={day.dayIndex}
                    className="grid grid-cols-[44px_repeat(14,minmax(0,1fr))] items-center gap-1.5"
                  >
                    <span className="font-mono-tech text-[11px] text-[#9B9BA4]">
                      {day.label}
                    </span>
                    {day.cells.map((cell) => (
                      <div
                        key={cell.hour}
                        title={`${day.label}, ${String(cell.hour).padStart(2, "0")}:00 — ${cell.count} зап.`}
                        className="flex h-8 items-center justify-center border border-white/[0.04] font-mono-tech text-[10px]"
                        style={{
                          backgroundColor: getHeatColor(
                            cell.count,
                            analytics.heatmap.maxCount
                          ),
                          color:
                            cell.count > 0 &&
                            cell.count / Math.max(1, analytics.heatmap.maxCount) >
                              0.5
                              ? "#09090B"
                              : "#F4F1EA",
                        }}
                      >
                        {cell.count > 0 ? cell.count : ""}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
