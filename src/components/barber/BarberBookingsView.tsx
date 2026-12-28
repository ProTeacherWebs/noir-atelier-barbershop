"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, CheckCircle2, UserX } from "lucide-react";
import { formatDuration, formatUzs } from "@/lib/format";

const STATUS_META: Record<string, { label: string; cls: string }> = {
  PENDING: { label: "Ожидает оплаты", cls: "border-amber-500/40 text-amber-300" },
  CONFIRMED: { label: "Подтверждена", cls: "border-[#C8A26A]/50 text-[#C8A26A]" },
  COMPLETED: { label: "Завершена", cls: "border-emerald-500/40 text-emerald-300" },
  CANCELLED: { label: "Отменена", cls: "border-red-500/40 text-red-300" },
  NO_SHOW: { label: "Неявка", cls: "border-orange-500/40 text-orange-300" },
};

interface BarberBookingRow {
  id: string;
  date: string;
  time: string;
  endTime: string;
  status: string;
  source: string;
  priceUzs: number;
  durationMin: number;
  clientComment: string | null;
  client: { id: string; name: string; phone: string | null };
  service: { id: string; name: string };
}

type RangeTab = "today" | "week" | "month";

export function BarberBookingsView() {
  const [range, setRange] = useState<RangeTab>("week");
  const [bookings, setBookings] = useState<BarberBookingRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadBookings = useCallback(async (activeRange: RangeTab) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/barber/bookings?range=${activeRange}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as {
        bookings?: BarberBookingRow[];
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || "Ошибка загрузки записей");
      setBookings(json.bookings ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка загрузки");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBookings(range);
  }, [loadBookings, range]);

  const updateStatus = async (
    bookingId: string,
    status: "COMPLETED" | "NO_SHOW"
  ) => {
    setError(null);
    setNotice(null);
    const res = await fetch(`/api/barber/bookings/${bookingId}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(json.error || "Не удалось обновить статус");
      return;
    }
    setNotice(
      status === "COMPLETED"
        ? "Запись отмечена как завершённая"
        : "Запись отмечена как неявка"
    );
    await loadBookings(range);
  };

  const groupedByDate = bookings.reduce<Map<string, BarberBookingRow[]>>(
    (map, row) => {
      const list = map.get(row.date) ?? [];
      list.push(row);
      map.set(row.date, list);
      return map;
    },
    new Map()
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono-tech text-[11px] uppercase tracking-[0.2em] text-[#C8A26A]">
            Личное расписание
          </p>
          <h1 className="mt-2 font-editorial text-4xl text-[#F4F1EA]">
            Мои записи ({bookings.length})
          </h1>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: "today", label: "Сегодня" },
              { id: "week", label: "Неделя" },
              { id: "month", label: "Календарь" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setRange(tab.id)}
              className={`border px-4 py-2 text-[11px] uppercase tracking-[0.14em] transition-colors ${
                range === tab.id
                  ? "border-[#C8A26A] bg-[#C8A26A] font-semibold text-[#09090B]"
                  : "border-white/[0.12] bg-[#111114] text-[#9B9BA4] hover:text-[#F4F1EA]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="border border-red-500/40 bg-red-500/10 p-4 text-xs text-red-200">
          {error}
        </div>
      )}
      {notice && (
        <div className="border border-[#C8A26A]/40 bg-[#C8A26A]/10 p-4 text-xs text-[#C8A26A]">
          {notice}
        </div>
      )}

      {loading ? (
        <div className="h-48 animate-pulse border border-white/[0.06] bg-[#111114]" />
      ) : bookings.length === 0 ? (
        <div className="border border-white/[0.08] bg-[#111114] p-8 text-center text-sm text-[#9B9BA4]">
          На выбранный период записей пока нет.
        </div>
      ) : (
        <div className="space-y-6">
          {Array.from(groupedByDate.entries()).map(([date, rows]) => (
            <section
              key={date}
              className="border border-white/[0.08] bg-[#111114] p-5 sm:p-6"
            >
              <p className="hairline-b mb-4 pb-3 font-mono-tech text-xs uppercase tracking-[0.18em] text-[#C8A26A]">
                {date} · {rows.length}{" "}
                {rows.length === 1
                  ? "визит"
                  : rows.length < 5
                  ? "визита"
                  : "визитов"}
              </p>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {rows.map((bk) => {
                  const st = STATUS_META[bk.status] ?? {
                    label: bk.status,
                    cls: "border-white/20 text-[#9B9BA4]",
                  };
                  const canUpdate =
                    bk.status === "CONFIRMED" || bk.status === "PENDING";

                  return (
                    <article
                      key={bk.id}
                      className="flex flex-col justify-between border border-white/[0.08] bg-[#09090B] p-5"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono-tech text-base text-[#C8A26A]">
                            {bk.time}–{bk.endTime}
                          </span>
                          <span
                            className={`border px-2.5 py-0.5 font-mono-tech text-[10px] uppercase ${st.cls}`}
                          >
                            {st.label}
                          </span>
                        </div>

                        <div className="mt-3 flex items-baseline justify-between gap-3">
                          <Link
                            href={`/barber/clients/${bk.client.id}`}
                            className="group inline-flex items-center gap-1.5 font-editorial text-2xl text-[#F4F1EA] transition-colors hover:text-[#C8A26A]"
                          >
                            {bk.client.name}
                            <ArrowUpRight className="h-4 w-4 opacity-50 transition-opacity group-hover:opacity-100" />
                          </Link>
                          <span className="font-mono-tech text-xs text-[#9B9BA4]">
                            {bk.client.phone || "—"}
                          </span>
                        </div>

                        <p className="mt-1.5 text-sm text-[#F4F1EA]/85">
                          {bk.service.name} ·{" "}
                          <span className="font-mono-tech text-xs text-[#9B9BA4]">
                            {formatDuration(bk.durationMin)}
                          </span>{" "}
                          ·{" "}
                          <span className="font-mono-tech text-xs text-[#C8A26A]">
                            {formatUzs(bk.priceUzs)}
                          </span>
                        </p>

                        {bk.clientComment && (
                          <p className="mt-3 border-l border-[#C8A26A]/50 pl-3 text-xs italic text-[#9B9BA4]">
                            «{bk.clientComment}»
                          </p>
                        )}
                      </div>

                      <div className="hairline-t mt-4 flex flex-wrap items-center justify-between gap-2 pt-4">
                        <Link
                          href={`/barber/clients/${bk.client.id}`}
                          className="text-[11px] uppercase tracking-[0.14em] text-[#9B9BA4] transition-colors hover:text-[#C8A26A]"
                        >
                          История и заметки
                        </Link>

                        {canUpdate && (
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => updateStatus(bk.id, "COMPLETED")}
                              className="inline-flex items-center gap-1 border border-emerald-500/45 px-3 py-1.5 text-[10px] uppercase tracking-[0.12em] text-emerald-300 hover:bg-emerald-500/10"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Завершить
                            </button>
                            <button
                              type="button"
                              onClick={() => updateStatus(bk.id, "NO_SHOW")}
                              className="inline-flex items-center gap-1 border border-orange-500/45 px-3 py-1.5 text-[10px] uppercase tracking-[0.12em] text-orange-300 hover:bg-orange-500/10"
                            >
                              <UserX className="h-3.5 w-3.5" />
                              Неявка
                            </button>
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
