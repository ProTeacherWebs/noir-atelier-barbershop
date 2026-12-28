"use client";

import { useCallback, useEffect, useState } from "react";
import { CalendarDays, Plus, Table2, X } from "lucide-react";
import { formatUzs } from "@/lib/format";

const STATUS_META: Record<string, { label: string; cls: string }> = {
  PENDING: {
    label: "Ожидает оплаты",
    cls: "border-amber-500/40 text-amber-300",
  },
  CONFIRMED: {
    label: "Подтверждена",
    cls: "border-[#C8A26A]/50 text-[#C8A26A]",
  },
  COMPLETED: {
    label: "Завершена",
    cls: "border-emerald-500/40 text-emerald-300",
  },
  CANCELLED: { label: "Отменена", cls: "border-red-500/40 text-red-300" },
  NO_SHOW: { label: "Неявка", cls: "border-orange-500/40 text-orange-300" },
};

const SOURCE_LABELS: Record<string, string> = {
  WEB: "Сайт",
  TELEGRAM_MINI_APP: "Mini App",
  TELEGRAM_AI_BOT: "ИИ-бот",
  ADMIN: "Админка",
};

interface BookingRow {
  id: string;
  publicToken: string;
  date: string;
  time: string;
  endTime: string;
  status: string;
  source: string;
  priceUzs: number;
  durationMin: number;
  clientComment: string | null;
  barber: { id: string; name: string; grade: string };
  service: { id: string; name: string };
  client: { id: string; name: string; phone: string | null };
}

interface BarberSimple {
  id: string;
  name: string;
  grade: string;
}

interface ServiceSimple {
  id: string;
  name: string;
  durationMin: number;
  priceUzs: number;
}

export function AdminBookingsManager() {
  const [bookings, setBookings] = useState<BookingRow[]>([]);
  const [barbers, setBarbers] = useState<BarberSimple[]>([]);
  const [services, setServices] = useState<ServiceSimple[]>([]);
  const [viewMode, setViewMode] = useState<"table" | "calendar">("table");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [filters, setFilters] = useState({
    from: "",
    to: "",
    barberId: "",
    status: "",
    source: "",
    q: "",
  });

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    barberId: "",
    serviceId: "",
    date: "",
    time: "12:00",
    clientName: "",
    clientPhone: "",
    comment: "",
  });

  const [rescheduleTarget, setRescheduleTarget] = useState<BookingRow | null>(
    null
  );
  const [rescheduleForm, setRescheduleForm] = useState({
    date: "",
    time: "",
  });

  const loadBookings = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (filters.from) qs.set("from", filters.from);
      if (filters.to) qs.set("to", filters.to);
      if (filters.barberId) qs.set("barberId", filters.barberId);
      if (filters.status) qs.set("status", filters.status);
      if (filters.source) qs.set("source", filters.source);
      if (filters.q) qs.set("q", filters.q);

      const res = await fetch(`/api/admin/bookings?${qs.toString()}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as {
        bookings?: BookingRow[];
        barbers?: BarberSimple[];
        services?: ServiceSimple[];
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || "Ошибка загрузки записей");
      setBookings(json.bookings ?? []);
      if (json.barbers) {
        setBarbers(json.barbers);
        setCreateForm((prev) => ({
          ...prev,
          barberId: prev.barberId || json.barbers?.[0]?.id || "",
        }));
      }
      if (json.services) {
        setServices(json.services);
        setCreateForm((prev) => ({
          ...prev,
          serviceId: prev.serviceId || json.services?.[0]?.id || "",
        }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка загрузки");
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  const handleStatusChange = async (
    id: string,
    status: "CONFIRMED" | "COMPLETED" | "NO_SHOW"
  ) => {
    setError(null);
    const res = await fetch(`/api/admin/bookings/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "STATUS", status }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(json.error || "Не удалось обновить статус");
      return;
    }
    setNotice("Статус записи обновлён");
    await loadBookings();
  };

  const handleCancel = async (id: string) => {
    const reason = window.prompt("Причина отмены (необязательно):") ?? "";
    setError(null);
    const res = await fetch(`/api/admin/bookings/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "CANCEL", reason }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(json.error || "Не удалось отменить запись");
      return;
    }
    setNotice("Запись отменена");
    await loadBookings();
  };

  const handleCreateManual = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const res = await fetch("/api/admin/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(createForm),
    });
    const json = (await res.json()) as {
      error?: string;
      availableSlots?: string[];
    };
    if (!res.ok) {
      const hint = json.availableSlots?.length
        ? ` Свободно: ${json.availableSlots.slice(0, 6).join(", ")}`
        : "";
      setError((json.error || "Не удалось создать запись") + hint);
      return;
    }

    setCreateOpen(false);
    setCreateForm((prev) => ({
      ...prev,
      clientName: "",
      clientPhone: "",
      comment: "",
    }));
    setNotice("Запись создана вручную");
    await loadBookings();
  };

  const handleRescheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleTarget) return;
    setError(null);

    const res = await fetch(`/api/admin/bookings/${rescheduleTarget.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "RESCHEDULE",
        date: rescheduleForm.date,
        time: rescheduleForm.time,
      }),
    });
    const json = (await res.json()) as {
      error?: string;
      availableSlots?: string[];
    };
    if (!res.ok) {
      const hint = json.availableSlots?.length
        ? ` Свободно: ${json.availableSlots.slice(0, 6).join(", ")}`
        : "";
      setError((json.error || "Не удалось перенести запись") + hint);
      return;
    }

    setRescheduleTarget(null);
    setNotice("Запись перенесена");
    await loadBookings();
  };

  const groupedByDate = bookings.reduce<Map<string, BookingRow[]>>(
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
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono-tech text-[11px] uppercase tracking-[0.2em] text-[#C8A26A]">
            Журнал записей
          </p>
          <h1 className="mt-2 font-editorial text-4xl text-[#F4F1EA]">
            Записи ({bookings.length})
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode("table")}
            className={`inline-flex items-center gap-1.5 border px-3.5 py-2 text-[11px] uppercase tracking-[0.14em] ${
              viewMode === "table"
                ? "border-[#C8A26A] bg-[#C8A26A]/15 text-[#C8A26A]"
                : "border-white/[0.12] text-[#9B9BA4]"
            }`}
          >
            <Table2 className="h-3.5 w-3.5" />
            Таблица
          </button>
          <button
            type="button"
            onClick={() => setViewMode("calendar")}
            className={`inline-flex items-center gap-1.5 border px-3.5 py-2 text-[11px] uppercase tracking-[0.14em] ${
              viewMode === "calendar"
                ? "border-[#C8A26A] bg-[#C8A26A]/15 text-[#C8A26A]"
                : "border-white/[0.12] text-[#9B9BA4]"
            }`}
          >
            <CalendarDays className="h-3.5 w-3.5" />
            Календарь
          </button>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-2 bg-[#C8A26A] px-5 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#09090B]"
          >
            <Plus className="h-4 w-4" />
            Ручная запись
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-2.5 border border-white/[0.08] bg-[#111114] p-4 sm:grid-cols-2 lg:grid-cols-6">
        <input
          type="text"
          placeholder="Имя или телефон..."
          value={filters.q}
          onChange={(e) => setFilters({ ...filters, q: e.target.value })}
          className="border border-white/[0.12] bg-[#09090B] px-3 py-2 text-xs text-[#F4F1EA]"
        />
        <input
          type="date"
          value={filters.from}
          onChange={(e) => setFilters({ ...filters, from: e.target.value })}
          className="border border-white/[0.12] bg-[#09090B] px-3 py-2 font-mono-tech text-xs text-[#F4F1EA]"
        />
        <input
          type="date"
          value={filters.to}
          onChange={(e) => setFilters({ ...filters, to: e.target.value })}
          className="border border-white/[0.12] bg-[#09090B] px-3 py-2 font-mono-tech text-xs text-[#F4F1EA]"
        />
        <select
          value={filters.barberId}
          onChange={(e) => setFilters({ ...filters, barberId: e.target.value })}
          className="border border-white/[0.12] bg-[#09090B] px-3 py-2 text-xs text-[#F4F1EA]"
        >
          <option value="">Все мастера</option>
          {barbers.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
        <select
          value={filters.status}
          onChange={(e) => setFilters({ ...filters, status: e.target.value })}
          className="border border-white/[0.12] bg-[#09090B] px-3 py-2 text-xs text-[#F4F1EA]"
        >
          <option value="">Все статусы</option>
          {Object.entries(STATUS_META).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </select>
        <select
          value={filters.source}
          onChange={(e) => setFilters({ ...filters, source: e.target.value })}
          className="border border-white/[0.12] bg-[#09090B] px-3 py-2 text-xs text-[#F4F1EA]"
        >
          <option value="">Все источники</option>
          {Object.entries(SOURCE_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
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

      {/* Table or Calendar View */}
      {loading ? (
        <div className="h-48 animate-pulse border border-white/[0.06] bg-[#111114]" />
      ) : viewMode === "table" ? (
        <div className="overflow-x-auto border border-white/[0.08] bg-[#111114]">
          <table className="w-full min-w-[920px] text-left text-xs">
            <thead className="border-b border-white/[0.08] font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[#9B9BA4]">
              <tr>
                <th className="px-4 py-3">Дата / Время</th>
                <th className="px-4 py-3">Клиент</th>
                <th className="px-4 py-3">Мастер</th>
                <th className="px-4 py-3">Услуга</th>
                <th className="px-4 py-3">Источник</th>
                <th className="px-4 py-3">Статус</th>
                <th className="px-4 py-3 text-right">Действия</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {bookings.map((bk) => {
                const st = STATUS_META[bk.status] ?? {
                  label: bk.status,
                  cls: "border-white/20 text-[#9B9BA4]",
                };
                const isActive =
                  bk.status === "PENDING" || bk.status === "CONFIRMED";
                return (
                  <tr key={bk.id} className="hover:bg-white/[0.02]">
                    <td className="px-4 py-3 font-mono-tech text-[#F4F1EA]">
                      <div>{bk.date}</div>
                      <div className="text-[#C8A26A]">
                        {bk.time}–{bk.endTime}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-[#F4F1EA]">
                        {bk.client.name}
                      </div>
                      <div className="font-mono-tech text-[11px] text-[#9B9BA4]">
                        {bk.client.phone || "—"}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[#F4F1EA]">{bk.barber.name}</td>
                    <td className="px-4 py-3">
                      <div className="text-[#F4F1EA]">{bk.service.name}</div>
                      <div className="font-mono-tech text-[11px] text-[#9B9BA4]">
                        {formatUzs(bk.priceUzs)}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono-tech text-[11px] text-[#9B9BA4]">
                      {SOURCE_LABELS[bk.source] ?? bk.source}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block border px-2 py-0.5 font-mono-tech text-[10px] uppercase ${st.cls}`}
                      >
                        {st.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {isActive && (
                        <div className="inline-flex flex-wrap justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleStatusChange(bk.id, "COMPLETED")}
                            className="border border-emerald-500/40 px-2 py-1 text-[10px] uppercase text-emerald-300 hover:bg-emerald-500/10"
                          >
                            Завершить
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStatusChange(bk.id, "NO_SHOW")}
                            className="border border-orange-500/40 px-2 py-1 text-[10px] uppercase text-orange-300 hover:bg-orange-500/10"
                          >
                            Неявка
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRescheduleTarget(bk);
                              setRescheduleForm({
                                date: bk.date,
                                time: bk.time,
                              });
                            }}
                            className="border border-white/[0.14] px-2 py-1 text-[10px] uppercase text-[#F4F1EA]"
                          >
                            Перенос
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCancel(bk.id)}
                            className="border border-red-500/30 px-2 py-1 text-[10px] uppercase text-red-300"
                          >
                            Отмена
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="space-y-4">
          {Array.from(groupedByDate.entries())
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([date, rows]) => (
              <div
                key={date}
                className="border border-white/[0.08] bg-[#111114] p-5"
              >
                <p className="mb-3 font-mono-tech text-xs uppercase tracking-[0.16em] text-[#C8A26A]">
                  {date} · {rows.length} зап.
                </p>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                  {rows
                    .sort((a, b) => a.time.localeCompare(b.time))
                    .map((bk) => {
                      const st = STATUS_META[bk.status] ?? {
                        label: bk.status,
                        cls: "border-white/20 text-[#9B9BA4]",
                      };
                      return (
                        <div
                          key={bk.id}
                          className="border border-white/[0.08] bg-[#09090B] p-4 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono-tech text-sm text-[#C8A26A]">
                              {bk.time}–{bk.endTime}
                            </span>
                            <span
                              className={`border px-2 py-0.5 font-mono-tech text-[9px] uppercase ${st.cls}`}
                            >
                              {st.label}
                            </span>
                          </div>
                          <p className="mt-2 font-medium text-[#F4F1EA]">
                            {bk.client.name}
                          </p>
                          <p className="text-[#9B9BA4]">
                            {bk.service.name} · {bk.barber.name}
                          </p>
                        </div>
                      );
                    })}
                </div>
              </div>
            ))}
        </div>
      )}

      {/* Manual Booking Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleCreateManual}
            className="w-full max-w-lg space-y-4 border border-white/[0.12] bg-[#111114] p-6 sm:p-8"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-editorial text-3xl text-[#F4F1EA]">
                Ручная запись
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="text-[#9B9BA4]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <select
                required
                value={createForm.barberId}
                onChange={(e) =>
                  setCreateForm({ ...createForm, barberId: e.target.value })
                }
                className="border border-white/[0.12] bg-[#09090B] px-3 py-2.5 text-xs text-[#F4F1EA]"
              >
                {barbers.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
              <select
                required
                value={createForm.serviceId}
                onChange={(e) =>
                  setCreateForm({ ...createForm, serviceId: e.target.value })
                }
                className="border border-white/[0.12] bg-[#09090B] px-3 py-2.5 text-xs text-[#F4F1EA]"
              >
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({formatUzs(s.priceUzs)})
                  </option>
                ))}
              </select>
              <input
                type="date"
                required
                value={createForm.date}
                onChange={(e) =>
                  setCreateForm({ ...createForm, date: e.target.value })
                }
                className="border border-white/[0.12] bg-[#09090B] px-3 py-2.5 font-mono-tech text-xs text-[#F4F1EA]"
              />
              <input
                type="time"
                required
                value={createForm.time}
                onChange={(e) =>
                  setCreateForm({ ...createForm, time: e.target.value })
                }
                className="border border-white/[0.12] bg-[#09090B] px-3 py-2.5 font-mono-tech text-xs text-[#F4F1EA]"
              />
              <input
                required
                placeholder="Имя клиента *"
                value={createForm.clientName}
                onChange={(e) =>
                  setCreateForm({ ...createForm, clientName: e.target.value })
                }
                className="border border-white/[0.12] bg-[#09090B] px-3 py-2.5 text-xs text-[#F4F1EA]"
              />
              <input
                required
                placeholder="+998 90 123 45 67 *"
                value={createForm.clientPhone}
                onChange={(e) =>
                  setCreateForm({ ...createForm, clientPhone: e.target.value })
                }
                className="border border-white/[0.12] bg-[#09090B] px-3 py-2.5 font-mono-tech text-xs text-[#F4F1EA]"
              />
            </div>

            <textarea
              rows={2}
              placeholder="Комментарий"
              value={createForm.comment}
              onChange={(e) =>
                setCreateForm({ ...createForm, comment: e.target.value })
              }
              className="w-full border border-white/[0.12] bg-[#09090B] px-3 py-2 text-xs text-[#F4F1EA]"
            />

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="border border-white/[0.12] px-4 py-2 text-xs uppercase text-[#9B9BA4]"
              >
                Отмена
              </button>
              <button
                type="submit"
                className="bg-[#C8A26A] px-5 py-2 text-xs font-semibold uppercase text-[#09090B]"
              >
                Создать
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Reschedule Modal */}
      {rescheduleTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleRescheduleSubmit}
            className="w-full max-w-md space-y-4 border border-white/[0.12] bg-[#111114] p-6"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-editorial text-2xl text-[#F4F1EA]">
                Перенести запись
              </h2>
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="text-[#9B9BA4]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-xs text-[#9B9BA4]">
              {rescheduleTarget.client.name} · {rescheduleTarget.service.name}
            </p>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="date"
                required
                value={rescheduleForm.date}
                onChange={(e) =>
                  setRescheduleForm({ ...rescheduleForm, date: e.target.value })
                }
                className="border border-white/[0.12] bg-[#09090B] px-3 py-2 font-mono-tech text-xs text-[#F4F1EA]"
              />
              <input
                type="time"
                required
                value={rescheduleForm.time}
                onChange={(e) =>
                  setRescheduleForm({ ...rescheduleForm, time: e.target.value })
                }
                className="border border-white/[0.12] bg-[#09090B] px-3 py-2 font-mono-tech text-xs text-[#F4F1EA]"
              />
            </div>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="border border-white/[0.12] px-4 py-2 text-xs uppercase text-[#9B9BA4]"
              >
                Отмена
              </button>
              <button
                type="submit"
                className="bg-[#C8A26A] px-5 py-2 text-xs font-semibold uppercase text-[#09090B]"
              >
                Сохранить
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
