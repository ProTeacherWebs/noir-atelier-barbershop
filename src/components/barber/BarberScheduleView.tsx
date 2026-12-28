"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";

const DAY_ORDER = [
  { dayOfWeek: 1, label: "Понедельник" },
  { dayOfWeek: 2, label: "Вторник" },
  { dayOfWeek: 3, label: "Среда" },
  { dayOfWeek: 4, label: "Четверг" },
  { dayOfWeek: 5, label: "Пятница" },
  { dayOfWeek: 6, label: "Суббота" },
  { dayOfWeek: 0, label: "Воскресенье" },
];

const EXCEPTION_LABELS: Record<string, string> = {
  EXTRA_BREAK: "Перерыв / обед",
  DAY_OFF: "Выходной",
  VACATION: "Отпуск",
  SICK_LEAVE: "Больничный",
  CUSTOM_HOURS: "Разовые часы (админ)",
};

interface WorkingDay {
  dayOfWeek: number;
  isWorking: boolean;
  startTime: string;
  endTime: string;
  breakStart: string | null;
  breakEnd: string | null;
}

interface ExceptionRow {
  id: string;
  dateFrom: string;
  dateTo: string;
  type: string;
  startTime: string | null;
  endTime: string | null;
  reason: string | null;
  createdByRole: string;
}

export function BarberScheduleView() {
  const [hours, setHours] = useState<WorkingDay[]>([]);
  const [exceptions, setExceptions] = useState<ExceptionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [form, setForm] = useState({
    type: "EXTRA_BREAK" as "EXTRA_BREAK" | "DAY_OFF" | "VACATION" | "SICK_LEAVE",
    dateFrom: "",
    dateTo: "",
    startTime: "15:00",
    endTime: "16:00",
    reason: "",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/barber/schedule", { cache: "no-store" });
      const json = (await res.json()) as {
        workingHours?: WorkingDay[];
        exceptions?: ExceptionRow[];
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || "Ошибка загрузки графика");
      setHours(json.workingHours ?? []);
      setExceptions(json.exceptions ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка загрузки");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.dateFrom) return;
    setError(null);
    setNotice(null);

    const res = await fetch("/api/barber/schedule/exceptions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: form.type,
        dateFrom: form.dateFrom,
        dateTo: form.dateTo || form.dateFrom,
        startTime: form.type === "EXTRA_BREAK" ? form.startTime : null,
        endTime: form.type === "EXTRA_BREAK" ? form.endTime : null,
        reason: form.reason || null,
      }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(json.error || "Не удалось добавить исключение");
      return;
    }

    setForm({ ...form, dateFrom: "", dateTo: "", reason: "" });
    setNotice("Исключение добавлено в ваш график");
    await loadData();
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/barber/schedule/exceptions/${id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      await loadData();
    }
  };

  const whMap = new Map(hours.map((h) => [h.dayOfWeek, h]));

  return (
    <div className="space-y-8">
      <div>
        <p className="font-mono-tech text-[11px] uppercase tracking-[0.2em] text-[#C8A26A]">
          Рабочее время
        </p>
        <h1 className="mt-2 font-editorial text-4xl text-[#F4F1EA]">
          Мой график и исключения
        </h1>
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

      {/* Regular Hours (Read-only) */}
      <div className="border border-white/[0.08] bg-[#111114] p-6">
        <p className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#C8A26A]">
          Регулярные смены (настраивает администратор)
        </p>
        <h2 className="mb-5 mt-1 font-editorial text-2xl text-[#F4F1EA]">
          Недельный график
        </h2>

        {loading ? (
          <div className="h-44 animate-pulse bg-[#09090B]" />
        ) : (
          <div className="divide-y divide-white/[0.06] border border-white/[0.06] bg-[#09090B]">
            {DAY_ORDER.map((d) => {
              const row = whMap.get(d.dayOfWeek);
              return (
                <div
                  key={d.dayOfWeek}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
                >
                  <span className="text-[#F4F1EA]">{d.label}</span>
                  {row && row.isWorking ? (
                    <div className="flex flex-wrap items-center gap-4 font-mono-tech text-xs">
                      <span className="text-[#C8A26A]">
                        {row.startTime} — {row.endTime}
                      </span>
                      {row.breakStart && row.breakEnd && (
                        <span className="text-[#9B9BA4]">
                          Обед: {row.breakStart}–{row.breakEnd}
                        </span>
                      )}
                    </div>
                  ) : (
                    <span className="font-mono-tech text-xs uppercase text-[#9B9BA4]">
                      Выходной
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add & Manage Exceptions */}
      <div className="border border-white/[0.08] bg-[#111114] p-6">
        <h2 className="mb-5 font-editorial text-2xl text-[#F4F1EA]">
          Перерывы, выходные, отпуск и больничный
        </h2>

        <form
          onSubmit={handleAdd}
          className="grid grid-cols-1 gap-3 border border-white/[0.08] bg-[#09090B] p-4 sm:grid-cols-2 lg:grid-cols-6"
        >
          <select
            value={form.type}
            onChange={(e) =>
              setForm({
                ...form,
                type: e.target.value as typeof form.type,
              })
            }
            className="border border-white/[0.12] bg-[#111114] px-3 py-2 text-xs text-[#F4F1EA]"
          >
            <option value="EXTRA_BREAK">Перерыв / обед</option>
            <option value="DAY_OFF">Выходной</option>
            <option value="VACATION">Отпуск</option>
            <option value="SICK_LEAVE">Больничный</option>
          </select>

          <input
            type="date"
            required
            value={form.dateFrom}
            onChange={(e) => setForm({ ...form, dateFrom: e.target.value })}
            className="border border-white/[0.12] bg-[#111114] px-3 py-2 font-mono-tech text-xs text-[#F4F1EA]"
          />

          <input
            type="date"
            value={form.dateTo}
            onChange={(e) => setForm({ ...form, dateTo: e.target.value })}
            placeholder="По дату"
            className="border border-white/[0.12] bg-[#111114] px-3 py-2 font-mono-tech text-xs text-[#F4F1EA]"
          />

          {form.type === "EXTRA_BREAK" ? (
            <div className="flex items-center gap-1">
              <input
                type="time"
                required
                value={form.startTime}
                onChange={(e) =>
                  setForm({ ...form, startTime: e.target.value })
                }
                className="w-full border border-white/[0.12] bg-[#111114] px-2 py-2 font-mono-tech text-xs text-[#F4F1EA]"
              />
              <input
                type="time"
                required
                value={form.endTime}
                onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                className="w-full border border-white/[0.12] bg-[#111114] px-2 py-2 font-mono-tech text-xs text-[#F4F1EA]"
              />
            </div>
          ) : (
            <span className="hidden lg:block" />
          )}

          <input
            value={form.reason}
            onChange={(e) => setForm({ ...form, reason: e.target.value })}
            placeholder="Причина (необяз.)"
            className="border border-white/[0.12] bg-[#111114] px-3 py-2 text-xs text-[#F4F1EA]"
          />

          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 bg-[#C8A26A] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#09090B]"
          >
            <Plus className="h-3.5 w-3.5" />
            Добавить
          </button>
        </form>

        <div className="mt-5 space-y-2">
          {exceptions.length === 0 ? (
            <p className="text-xs text-[#9B9BA4]">Исключений пока нет.</p>
          ) : (
            exceptions.map((ex) => (
              <div
                key={ex.id}
                className="flex flex-wrap items-center justify-between gap-3 border border-white/[0.06] bg-[#09090B] px-4 py-3 text-xs"
              >
                <div className="flex flex-wrap items-center gap-3">
                  <span className="border border-[#C8A26A]/40 bg-[#C8A26A]/10 px-2.5 py-0.5 font-mono-tech text-[10px] uppercase text-[#C8A26A]">
                    {EXCEPTION_LABELS[ex.type] ?? ex.type}
                  </span>
                  <span className="font-mono-tech text-[#F4F1EA]">
                    {ex.dateFrom === ex.dateTo
                      ? ex.dateFrom
                      : `${ex.dateFrom} — ${ex.dateTo}`}
                  </span>
                  {ex.startTime && ex.endTime && (
                    <span className="font-mono-tech text-[#9B9BA4]">
                      {ex.startTime}–{ex.endTime}
                    </span>
                  )}
                  {ex.reason && (
                    <span className="text-[#9B9BA4]">{ex.reason}</span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handleDelete(ex.id)}
                  className="text-[#9B9BA4] hover:text-red-300"
                  aria-label="Удалить исключение"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
