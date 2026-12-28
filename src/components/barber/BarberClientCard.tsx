"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Save } from "lucide-react";
import { formatDuration, formatUzs } from "@/lib/format";

interface ClientData {
  id: string;
  name: string;
  phone: string | null;
  telegramUsername: string | null;
}

interface VisitRow {
  id: string;
  date: string;
  time: string;
  status: string;
  priceUzs: number;
  durationMin: number;
  serviceName: string;
  clientComment: string | null;
}

const STATUS_LABELS: Record<string, string> = {
  PENDING: "Ожидает оплаты",
  CONFIRMED: "Подтверждена",
  COMPLETED: "Завершена",
  CANCELLED: "Отменена",
  NO_SHOW: "Неявка",
};

export function BarberClientCard({ clientId }: { clientId: string }) {
  const [client, setClient] = useState<ClientData | null>(null);
  const [visits, setVisits] = useState<VisitRow[]>([]);
  const [note, setNote] = useState("");
  const [noteUpdatedAt, setNoteUpdatedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadClient = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/barber/clients/${clientId}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as {
        client?: ClientData;
        visits?: VisitRow[];
        note?: string;
        noteUpdatedAt?: string | null;
        error?: string;
      };
      if (!res.ok || !json.client) {
        throw new Error(json.error || "Клиент не найден");
      }
      setClient(json.client);
      setVisits(json.visits ?? []);
      setNote(json.note ?? "");
      setNoteUpdatedAt(json.noteUpdatedAt ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка загрузки");
    } finally {
      setLoading(false);
    }
  }, [clientId]);

  useEffect(() => {
    void loadClient();
  }, [loadClient]);

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/barber/clients/${clientId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note }),
      });
      const json = (await res.json()) as {
        noteUpdatedAt?: string;
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || "Не удалось сохранить заметку");
      setNoteUpdatedAt(json.noteUpdatedAt ?? null);
      setNotice("Приватная заметка сохранена");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка сохранения");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <Link
        href="/barber"
        className="inline-flex items-center gap-2 font-mono-tech text-[11px] uppercase tracking-[0.16em] text-[#9B9BA4] hover:text-[#C8A26A]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />К моим записям
      </Link>

      {loading ? (
        <div className="h-56 animate-pulse border border-white/[0.06] bg-[#111114]" />
      ) : error && !client ? (
        <div className="border border-red-500/40 bg-red-500/10 p-6 text-sm text-red-200">
          {error}
        </div>
      ) : client ? (
        <>
          <div className="border border-white/[0.08] bg-[#111114] p-6 sm:p-8">
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.2em] text-[#C8A26A]">
              Карточка клиента
            </p>
            <h1 className="mt-2 font-editorial text-4xl text-[#F4F1EA]">
              {client.name}
            </h1>
            <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 font-mono-tech text-xs text-[#9B9BA4]">
              <span>{client.phone || "телефон не указан"}</span>
              {client.telegramUsername && (
                <span className="text-[#C8A26A]">@{client.telegramUsername}</span>
              )}
              <span>Визитов к вам: {visits.length}</span>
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

          {/* Private Barber Notes */}
          <form
            onSubmit={handleSaveNote}
            className="border border-white/[0.08] bg-[#111114] p-6 sm:p-8"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#C8A26A]">
                  Приватная заметка (видна только вам)
                </p>
                <h2 className="mt-1 font-editorial text-2xl text-[#F4F1EA]">
                  Детали стрижки и предпочтения
                </h2>
              </div>
              {noteUpdatedAt && (
                <span className="font-mono-tech text-[10px] text-[#9B9BA4]">
                  Обновлено:{" "}
                  {new Date(noteUpdatedAt).toLocaleString("ru-RU", {
                    timeZone: "Asia/Tashkent",
                  })}
                </span>
              )}
            </div>

            <textarea
              rows={5}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Насадки, переходы, особенности роста волос, любимый стайлинг и напиток..."
              className="mt-4 w-full border border-white/[0.12] bg-[#09090B] px-4 py-3 text-sm leading-relaxed text-[#F4F1EA] placeholder:text-[#9B9BA4]/50 focus:border-[#C8A26A] focus:outline-none"
            />

            <div className="mt-4 flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 bg-[#C8A26A] px-6 py-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#09090B] hover:bg-[#F4F1EA] disabled:opacity-60"
              >
                <Save className="h-3.5 w-3.5" />
                {saving ? "Сохраняем..." : "Сохранить заметку"}
              </button>
            </div>
          </form>

          {/* Visit History */}
          <div className="border border-white/[0.08] bg-[#111114] p-6 sm:p-8">
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#C8A26A]">
              История
            </p>
            <h2 className="mb-5 mt-1 font-editorial text-2xl text-[#F4F1EA]">
              Визиты к вам ({visits.length})
            </h2>

            <div className="space-y-3">
              {visits.map((v) => (
                <div
                  key={v.id}
                  className="flex flex-wrap items-center justify-between gap-4 border border-white/[0.06] bg-[#09090B] p-4 text-xs"
                >
                  <div>
                    <p className="font-mono-tech text-sm text-[#C8A26A]">
                      {v.date} · {v.time}
                    </p>
                    <p className="mt-1 text-sm text-[#F4F1EA]">
                      {v.serviceName}
                    </p>
                    {v.clientComment && (
                      <p className="mt-1 italic text-[#9B9BA4]">
                        «{v.clientComment}»
                      </p>
                    )}
                  </div>
                  <div className="text-right font-mono-tech">
                    <p className="text-[#F4F1EA]">{formatUzs(v.priceUzs)}</p>
                    <p className="text-[#9B9BA4]">
                      {formatDuration(v.durationMin)} ·{" "}
                      {STATUS_LABELS[v.status] ?? v.status}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
