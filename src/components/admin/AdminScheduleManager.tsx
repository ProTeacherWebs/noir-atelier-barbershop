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
  DAY_OFF: "Выходной",
  VACATION: "Отпуск",
  SICK_LEAVE: "Больничный",
  CUSTOM_HOURS: "Разовые часы",
  EXTRA_BREAK: "Доп. перерыв",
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
  type: "DAY_OFF" | "VACATION" | "SICK_LEAVE" | "CUSTOM_HOURS" | "EXTRA_BREAK";
  startTime: string | null;
  endTime: string | null;
  reason: string | null;
  createdByRole: string;
}

interface BarberSimple {
  id: string;
  name: string;
  grade: string;
}

function buildDefaultDays(): WorkingDay[] {
  return DAY_ORDER.map((d) => ({
    dayOfWeek: d.dayOfWeek,
    isWorking: d.dayOfWeek !== 1,
    startTime: "10:00",
    endTime: "22:00",
    breakStart: d.dayOfWeek !== 1 ? "14:00" : null,
    breakEnd: d.dayOfWeek !== 1 ? "15:00" : null,
  }));
}

export function AdminScheduleManager() {
  const [barbers, setBarbers] = useState<BarberSimple[]>([]);
  const [barberId, setBarberId] = useState<string>("");
  const [days, setDays] = useState<WorkingDay[]>(buildDefaultDays());
  const [exceptions, setExceptions] = useState<ExceptionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [exForm, setExForm] = useState({
    type: "DAY_OFF" as ExceptionRow["type"],
    dateFrom: "",
    dateTo: "",
    startTime: "12:00",
    endTime: "18:00",
    reason: "",
  });

  const loadSchedule = useCallback(async (targetId?: string) => {
    setLoading(true);
    setError(null);
    try {
      const qs = targetId ? `?barberId=${encodeURIComponent(targetId)}` : "";
      const res = await fetch(`/api/admin/schedule${qs}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as {
        barbers?: BarberSimple[];
        barberId?: string;
        workingHours?: WorkingDay[];
        exceptions?: ExceptionRow[];
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || "Ошибка загрузки графика");
      setBarbers(json.barbers ?? []);
      setBarberId(json.barberId ?? "");
      setExceptions(json.exceptions ?? []);

      const whMap = new Map(
        (json.workingHours ?? []).map((w) => [w.dayOfWeek, w])
      );
      setDays(
        DAY_ORDER.map((d) => {
          const existing = whMap.get(d.dayOfWeek);
          return (
            existing ?? {
              dayOfWeek: d.dayOfWeek,
              isWorking: d.dayOfWeek !== 1,
              startTime: "10:00",
              endTime: "22:00",
              breakStart: "14:00",
              breakEnd: "15:00",
            }
          );
        })
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка загрузки");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSchedule();
  }, [loadSchedule]);

  const handleSaveHours = async () => {
    if (!barberId) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/schedule", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ barberId, days }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Ошибка сохранения");
      setNotice("Регулярный график сохранён");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка сохранения");
    } finally {
      setSaving(false);
    }
  };

  const handleCreateException = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!barberId || !exForm.dateFrom) return;
    setError(null);
    setNotice(null);

    const needsTime =
      exForm.type === "CUSTOM_HOURS" || exForm.type === "EXTRA_BREAK";
    const res = await fetch("/api/admin/schedule/exceptions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        barberId,
        type: exForm.type,
        dateFrom: exForm.dateFrom,
        dateTo: exForm.dateTo || exForm.dateFrom,
        startTime: needsTime ? exForm.startTime : null,
        endTime: needsTime ? exForm.endTime : null,
        reason: exForm.reason || null,
      }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(json.error || "Не удалось добавить исключение");
      return;
    }

    setExForm({ ...exForm, dateFrom: "", dateTo: "", reason: "" });
    setNotice("Исключение добавлено");
    await loadSchedule(barberId);
  };

  const handleDeleteException = async (id: string) => {
    await fetch(`/api/admin/schedule/exceptions/${id}`, { method: "DELETE" });
    await loadSchedule(barberId);
  };

  const needsTime =
    exForm.type === "CUSTOM_HOURS" || exForm.type === "EXTRA_BREAK";

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono-tech text-[11px] uppercase tracking-[0.2em] text-[#C8A26A]">
            Рабочее время
          </p>
          <h1 className="mt-2 font-editorial text-4xl text-[#F4F1EA]">
            Расписание и исключения
          </h1>
        </div>

        <select
          value={barberId}
          onChange={(e) => void loadSchedule(e.target.value)}
          className="border border-white/[0.14] bg-[#111114] px-4 py-2.5 text-sm text-[#F4F1EA] focus:border-[#C8A26A] focus:outline-none"
        >
          {barbers.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name} ({b.grade})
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

      {/* Weekly Regular Working Hours */}
      <div className="border border-white/[0.08] bg-[#111114] p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-editorial text-2xl text-[#F4F1EA]">
            Регулярный график (Пн–Вс)
          </h2>
          <button
            type="button"
            disabled={saving || loading}
            onClick={handleSaveHours}
            className="bg-[#C8A26A] px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#09090B] hover:bg-[#F4F1EA] disabled:opacity-60"
          >
            {saving ? "Сохраняем..." : "Сохранить график"}
          </button>
        </div>

        <div className="space-y-2.5">
          {days.map((day, idx) => {
            const meta = DAY_ORDER.find((d) => d.dayOfWeek === day.dayOfWeek);
            return (
              <div
                key={day.dayOfWeek}
                className="grid grid-cols-1 items-center gap-3 border border-white/[0.06] bg-[#09090B] p-3 md:grid-cols-12"
              >
                <label className="flex items-center gap-2.5 text-sm text-[#F4F1EA] md:col-span-3">
                  <input
                    type="checkbox"
                    checked={day.isWorking}
                    onChange={(e) => {
                      const next = [...days];
                      next[idx] = { ...day, isWorking: e.target.checked };
                      setDays(next);
                    }}
                  />
                  {meta?.label}
                </label>

                <div className="flex items-center gap-2 md:col-span-4">
                  <span className="font-mono-tech text-[10px] uppercase text-[#9B9BA4]">
                    Смена
                  </span>
                  <input
                    type="time"
                    disabled={!day.isWorking}
                    value={day.startTime}
                    onChange={(e) => {
                      const next = [...days];
                      next[idx] = { ...day, startTime: e.target.value };
                      setDays(next);
                    }}
                    className="border border-white/[0.12] bg-[#111114] px-2 py-1.5 font-mono-tech text-xs text-[#F4F1EA] disabled:opacity-40"
                  />
                  <span className="text-[#9B9BA4]">—</span>
                  <input
                    type="time"
                    disabled={!day.isWorking}
                    value={day.endTime}
                    onChange={(e) => {
                      const next = [...days];
                      next[idx] = { ...day, endTime: e.target.value };
                      setDays(next);
                    }}
                    className="border border-white/[0.12] bg-[#111114] px-2 py-1.5 font-mono-tech text-xs text-[#F4F1EA] disabled:opacity-40"
                  />
                </div>

                <div className="flex items-center gap-2 md:col-span-5">
                  <span className="font-mono-tech text-[10px] uppercase text-[#9B9BA4]">
                    Обед
                  </span>
                  <input
                    type="time"
                    disabled={!day.isWorking}
                    value={day.breakStart ?? ""}
                    onChange={(e) => {
                      const next = [...days];
                      next[idx] = {
                        ...day,
                        breakStart: e.target.value || null,
                      };
                      setDays(next);
                    }}
                    className="border border-white/[0.12] bg-[#111114] px-2 py-1.5 font-mono-tech text-xs text-[#F4F1EA] disabled:opacity-40"
                  />
                  <span className="text-[#9B9BA4]">—</span>
                  <input
                    type="time"
                    disabled={!day.isWorking}
                    value={day.breakEnd ?? ""}
                    onChange={(e) => {
                      const next = [...days];
                      next[idx] = {
                        ...day,
                        breakEnd: e.target.value || null,
                      };
                      setDays(next);
                    }}
                    className="border border-white/[0.12] bg-[#111114] px-2 py-1.5 font-mono-tech text-xs text-[#F4F1EA] disabled:opacity-40"
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Exceptions Manager */}
      <div className="border border-white/[0.08] bg-[#111114] p-6">
        <h2 className="mb-5 font-editorial text-2xl text-[#F4F1EA]">
          Исключения (выходной, отпуск, больничный, разовые часы, перерыв)
        </h2>

        <form
          onSubmit={handleCreateException}
          className="grid grid-cols-1 gap-3 border border-white/[0.08] bg-[#09090B] p-4 sm:grid-cols-2 lg:grid-cols-6"
        >
          <select
            value={exForm.type}
            onChange={(e) =>
              setExForm({
                ...exForm,
                type: e.target.value as ExceptionRow["type"],
              })
            }
            className="border border-white/[0.12] bg-[#111114] px-3 py-2 text-xs text-[#F4F1EA]"
          >
            {Object.entries(EXCEPTION_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>

          <input
            type="date"
            required
            value={exForm.dateFrom}
            onChange={(e) => setExForm({ ...exForm, dateFrom: e.target.value })}
            className="border border-white/[0.12] bg-[#111114] px-3 py-2 font-mono-tech text-xs text-[#F4F1EA]"
          />

          <input
            type="date"
            value={exForm.dateTo}
            onChange={(e) => setExForm({ ...exForm, dateTo: e.target.value })}
            placeholder="По дату"
            className="border border-white/[0.12] bg-[#111114] px-3 py-2 font-mono-tech text-xs text-[#F4F1EA]"
          />

          {needsTime ? (
            <div className="flex items-center gap-1">
              <input
                type="time"
                required
                value={exForm.startTime}
                onChange={(e) =>
                  setExForm({ ...exForm, startTime: e.target.value })
                }
                className="w-full border border-white/[0.12] bg-[#111114] px-2 py-2 font-mono-tech text-xs text-[#F4F1EA]"
              />
              <input
                type="time"
                required
                value={exForm.endTime}
                onChange={(e) =>
                  setExForm({ ...exForm, endTime: e.target.value })
                }
                className="w-full border border-white/[0.12] bg-[#111114] px-2 py-2 font-mono-tech text-xs text-[#F4F1EA]"
              />
            </div>
          ) : (
            <input
              value={exForm.reason}
              onChange={(e) => setExForm({ ...exForm, reason: e.target.value })}
              placeholder="Причина (необяз.)"
              className="border border-white/[0.12] bg-[#111114] px-3 py-2 text-xs text-[#F4F1EA]"
            />
          )}

          {needsTime ? (
            <input
              value={exForm.reason}
              onChange={(e) => setExForm({ ...exForm, reason: e.target.value })}
              placeholder="Причина"
              className="border border-white/[0.12] bg-[#111114] px-3 py-2 text-xs text-[#F4F1EA]"
            />
          ) : (
            <span className="hidden lg:block" />
          )}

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
            <p className="text-xs text-[#9B9BA4]">
              Для этого мастера пока нет исключений.
            </p>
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
                  onClick={() => handleDeleteException(ex.id)}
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
