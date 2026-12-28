"use client";

import { useCallback, useEffect, useState } from "react";
import { Eye, EyeOff, Star, Trash2 } from "lucide-react";
import { formatReviewDateRu } from "@/lib/format";

interface ReviewRow {
  id: string;
  rating: number;
  comment: string | null;
  adminReply: string | null;
  isPublished: boolean;
  source: string;
  createdAt: string;
  barber: { id: string; name: string; grade: string };
  client: { id: string; name: string; phone: string | null };
  booking: { id: string; service: { name: string } } | null;
}

export function AdminReviewsManager() {
  const [reviews, setReviews] = useState<ReviewRow[]>([]);
  const [replies, setReplies] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadReviews = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/reviews", { cache: "no-store" });
      const json = (await res.json()) as {
        reviews?: ReviewRow[];
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || "Ошибка загрузки отзывов");
      const list = json.reviews ?? [];
      setReviews(list);
      const map: Record<string, string> = {};
      for (const r of list) {
        map[r.id] = r.adminReply ?? "";
      }
      setReplies(map);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка загрузки");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReviews();
  }, [loadReviews]);

  const togglePublish = async (review: ReviewRow) => {
    setError(null);
    const res = await fetch(`/api/admin/reviews/${review.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPublished: !review.isPublished }),
    });
    if (!res.ok) {
      setError("Не удалось изменить видимость отзыва");
      return;
    }
    setNotice(
      !review.isPublished ? "Отзыв опубликован на сайте" : "Отзыв скрыт"
    );
    await loadReviews();
  };

  const saveReply = async (id: string) => {
    setError(null);
    const res = await fetch(`/api/admin/reviews/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ adminReply: replies[id] ?? "" }),
    });
    if (!res.ok) {
      setError("Не удалось сохранить ответ");
      return;
    }
    setNotice("Ответ администратора сохранён");
    await loadReviews();
  };

  const deleteReview = async (id: string) => {
    if (!window.confirm("Удалить отзыв?")) return;
    await fetch(`/api/admin/reviews/${id}`, { method: "DELETE" });
    await loadReviews();
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="font-mono-tech text-[11px] uppercase tracking-[0.2em] text-[#C8A26A]">
          Репутация
        </p>
        <h1 className="mt-2 font-editorial text-4xl text-[#F4F1EA]">
          Модерация отзывов ({reviews.length})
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

      {loading ? (
        <div className="h-48 animate-pulse border border-white/[0.06] bg-[#111114]" />
      ) : (
        <div className="space-y-4">
          {reviews.map((review) => (
            <article
              key={review.id}
              className="border border-white/[0.08] bg-[#111114] p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-0.5">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`h-3.5 w-3.5 ${
                            i < review.rating
                              ? "fill-[#C8A26A] text-[#C8A26A]"
                              : "text-[#9B9BA4]/30"
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-sm font-medium text-[#F4F1EA]">
                      {review.client.name}
                    </span>
                    <span className="font-mono-tech text-[11px] text-[#9B9BA4]">
                      Мастер: {review.barber.name}
                    </span>
                    <span className="font-mono-tech text-[11px] text-[#9B9BA4]">
                      {formatReviewDateRu(review.createdAt)}
                    </span>
                  </div>
                  {review.booking && (
                    <p className="mt-1 font-mono-tech text-[10px] uppercase text-[#C8A26A]">
                      {review.booking.service.name}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => togglePublish(review)}
                    className={`inline-flex items-center gap-1.5 border px-3 py-1.5 text-[10px] uppercase tracking-[0.14em] ${
                      review.isPublished
                        ? "border-emerald-500/40 text-emerald-300"
                        : "border-white/[0.12] text-[#9B9BA4]"
                    }`}
                  >
                    {review.isPublished ? (
                      <>
                        <Eye className="h-3.5 w-3.5" />
                        Опубликован
                      </>
                    ) : (
                      <>
                        <EyeOff className="h-3.5 w-3.5" />
                        Скрыт
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteReview(review.id)}
                    className="border border-white/[0.08] p-1.5 text-[#9B9BA4] hover:border-red-500/40 hover:text-red-300"
                    aria-label="Удалить отзыв"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <p className="mt-4 font-editorial text-2xl text-[#F4F1EA]">
                «{review.comment || "Без текстового комментария"}»
              </p>

              <div className="hairline-t mt-5 flex flex-col gap-2 pt-4 sm:flex-row">
                <input
                  value={replies[review.id] ?? ""}
                  onChange={(e) =>
                    setReplies((prev) => ({
                      ...prev,
                      [review.id]: e.target.value,
                    }))
                  }
                  placeholder="Ответ администратора..."
                  className="min-w-0 flex-1 border border-white/[0.12] bg-[#09090B] px-3 py-2 text-xs text-[#F4F1EA]"
                />
                <button
                  type="button"
                  onClick={() => saveReply(review.id)}
                  className="border border-[#C8A26A]/60 px-4 py-2 text-[10px] uppercase tracking-[0.14em] text-[#C8A26A] hover:bg-[#C8A26A] hover:text-[#09090B]"
                >
                  Сохранить ответ
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
