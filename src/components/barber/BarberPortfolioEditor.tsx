"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  Save,
  Trash2,
  Upload,
} from "lucide-react";

interface PortfolioImg {
  id: string;
  imageUrl: string;
  caption: string | null;
  sortOrder: number;
}

interface BarberProfile {
  id: string;
  slug: string;
  name: string;
  grade: string;
  bio: string;
  approach: string;
  specialties: string[];
  avatarUrl: string;
  portfolio: PortfolioImg[];
}

export function BarberPortfolioEditor() {
  const [profile, setProfile] = useState<BarberProfile | null>(null);
  const [bio, setBio] = useState("");
  const [approach, setApproach] = useState("");
  const [specialtiesText, setSpecialtiesText] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [portfolio, setPortfolio] = useState<PortfolioImg[]>([]);
  const [newCaption, setNewCaption] = useState("");
  const [captions, setCaptions] = useState<Record<string, string>>({});

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadMe = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/barber/me", { cache: "no-store" });
      const json = (await res.json()) as {
        barber?: BarberProfile;
        error?: string;
      };
      if (!res.ok || !json.barber) {
        throw new Error(json.error || "Ошибка загрузки профиля");
      }
      const b = json.barber;
      setProfile(b);
      setBio(b.bio);
      setApproach(b.approach);
      setSpecialtiesText(b.specialties.join(", "));
      setAvatarUrl(b.avatarUrl);
      setPortfolio(b.portfolio);
      const capMap: Record<string, string> = {};
      for (const img of b.portfolio) {
        capMap[img.id] = img.caption ?? "";
      }
      setCaptions(capMap);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка загрузки");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMe();
  }, [loadMe]);

  const uploadFile = async (file: File): Promise<string | null> => {
    setUploading(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/uploads", { method: "POST", body: fd });
      const json = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !json.url) {
        throw new Error(json.error || "Не удалось загрузить файл");
      }
      return json.url;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка загрузки");
      return null;
    } finally {
      setUploading(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);

    try {
      const specialties = specialtiesText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await fetch("/api/barber/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bio,
          approach,
          specialties,
          avatarUrl: avatarUrl || undefined,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Не удалось сохранить профиль");
      setNotice("Профиль обновлён и синхронизирован с сайтом");
      await loadMe();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка сохранения");
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarUpload = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const url = await uploadFile(file);
    if (url) setAvatarUrl(url);
  };

  const handlePortfolioUpload = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const url = await uploadFile(file);
    if (!url) return;

    const res = await fetch("/api/barber/portfolio", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        imageUrl: url,
        caption: newCaption.trim() || undefined,
      }),
    });
    if (res.ok) {
      setNewCaption("");
      setNotice("Фото добавлено в портфолио");
      await loadMe();
    }
  };

  const handleSaveCaption = async (id: string) => {
    await fetch(`/api/barber/portfolio/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ caption: captions[id] ?? "" }),
    });
    setNotice("Подпись сохранена");
  };

  const handleDeletePhoto = async (id: string) => {
    if (!window.confirm("Удалить фото из портфолио?")) return;
    await fetch(`/api/barber/portfolio/${id}`, { method: "DELETE" });
    await loadMe();
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= portfolio.length) return;
    const next = [...portfolio];
    const [moved] = next.splice(index, 1);
    next.splice(targetIdx, 0, moved);
    setPortfolio(next);

    await fetch("/api/barber/portfolio/reorder", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderedIds: next.map((img) => img.id) }),
    });
  };

  if (loading) {
    return <div className="h-64 animate-pulse border border-white/[0.06] bg-[#111114]" />;
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono-tech text-[11px] uppercase tracking-[0.2em] text-[#C8A26A]">
            Публичная витрина
          </p>
          <h1 className="mt-2 font-editorial text-4xl text-[#F4F1EA]">
            Профиль и портфолио
          </h1>
        </div>

        {profile && (
          <Link
            href={`/barbers/${profile.slug}`}
            className="inline-flex items-center gap-2 border border-[#C8A26A]/50 px-4 py-2.5 text-[11px] uppercase tracking-[0.14em] text-[#C8A26A] hover:bg-[#C8A26A]/10"
          >
            Посмотреть на сайте
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        )}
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

      {/* Profile Editor */}
      <form
        onSubmit={handleSaveProfile}
        className="space-y-5 border border-white/[0.08] bg-[#111114] p-6 sm:p-8"
      >
        <h2 className="font-editorial text-2xl text-[#F4F1EA]">
          О мастере и подходе
        </h2>

        <div className="flex flex-wrap items-center gap-5">
          {avatarUrl && (
            <div className="relative h-24 w-20 shrink-0 overflow-hidden border border-white/[0.1] bg-[#09090B]">
              <Image
                src={avatarUrl}
                alt={profile?.name || "Аватар"}
                fill
                unoptimized
                sizes="80px"
                className="object-cover object-top"
              />
            </div>
          )}
          <label className="inline-flex cursor-pointer items-center gap-2 border border-[#C8A26A]/50 px-4 py-2.5 text-[11px] uppercase tracking-[0.14em] text-[#C8A26A] hover:bg-[#C8A26A]/10">
            <Upload className="h-3.5 w-3.5" />
            {uploading ? "Загрузка..." : "Обновить фото"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleAvatarUpload}
              className="hidden"
            />
          </label>
        </div>

        <div>
          <label className="mb-1.5 block font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#9B9BA4]">
            Специализации (через запятую)
          </label>
          <input
            value={specialtiesText}
            onChange={(e) => setSpecialtiesText(e.target.value)}
            className="w-full border border-white/[0.12] bg-[#09090B] px-4 py-3 text-sm text-[#F4F1EA]"
          />
        </div>

        <div>
          <label className="mb-1.5 block font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#9B9BA4]">
            Биография
          </label>
          <textarea
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full border border-white/[0.12] bg-[#09090B] px-4 py-3 text-sm text-[#F4F1EA]"
          />
        </div>

        <div>
          <label className="mb-1.5 block font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#9B9BA4]">
            Подход к работе (цитата на странице мастера)
          </label>
          <textarea
            rows={2}
            value={approach}
            onChange={(e) => setApproach(e.target.value)}
            className="w-full border border-white/[0.12] bg-[#09090B] px-4 py-3 text-sm text-[#F4F1EA]"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 bg-[#C8A26A] px-6 py-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#09090B] hover:bg-[#F4F1EA] disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? "Сохраняем..." : "Сохранить профиль"}
          </button>
        </div>
      </form>

      {/* Portfolio Manager */}
      <div className="space-y-5 border border-white/[0.08] bg-[#111114] p-6 sm:p-8">
        <div>
          <h2 className="font-editorial text-2xl text-[#F4F1EA]">
            Галерея работ ({portfolio.length})
          </h2>
          <p className="mt-1 text-xs text-[#9B9BA4]">
            Фотографии и их порядок сразу синхронизируются со слайдером на
            вашей странице `/barbers/{profile?.slug}`.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <input
            value={newCaption}
            onChange={(e) => setNewCaption(e.target.value)}
            placeholder="Подпись к новой работе..."
            className="min-w-0 flex-1 border border-white/[0.12] bg-[#09090B] px-3 py-2.5 text-xs text-[#F4F1EA]"
          />
          <label className="inline-flex cursor-pointer items-center gap-2 bg-[#C8A26A] px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#09090B]">
            <Upload className="h-3.5 w-3.5" />
            {uploading ? "Загрузка..." : "Загрузить работу"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handlePortfolioUpload}
              className="hidden"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {portfolio.map((img, idx) => (
            <div
              key={img.id}
              className="flex flex-col border border-white/[0.08] bg-[#09090B]"
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden">
                <Image
                  src={img.imageUrl}
                  alt={img.caption || `Работа ${idx + 1}`}
                  fill
                  unoptimized
                  sizes="320px"
                  className="object-cover"
                />
                <span className="absolute left-2 top-2 bg-black/75 px-2 py-0.5 font-mono-tech text-[10px] text-[#C8A26A]">
                  #{idx + 1}
                </span>
              </div>

              <div className="space-y-2 p-3">
                <div className="flex gap-1.5">
                  <input
                    value={captions[img.id] ?? ""}
                    onChange={(e) =>
                      setCaptions((prev) => ({
                        ...prev,
                        [img.id]: e.target.value,
                      }))
                    }
                    placeholder="Подпись"
                    className="min-w-0 flex-1 border border-white/[0.1] bg-[#111114] px-2 py-1 text-xs text-[#F4F1EA]"
                  />
                  <button
                    type="button"
                    onClick={() => handleSaveCaption(img.id)}
                    className="border border-white/[0.12] px-2 text-[10px] uppercase text-[#C8A26A]"
                  >
                    Ок
                  </button>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <div className="flex gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMove(idx, -1)}
                      className="border border-white/[0.1] p-1 text-[#9B9BA4] hover:text-[#F4F1EA] disabled:opacity-30"
                      aria-label="Выше"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === portfolio.length - 1}
                      onClick={() => handleMove(idx, 1)}
                      className="border border-white/[0.1] p-1 text-[#9B9BA4] hover:text-[#F4F1EA] disabled:opacity-30"
                      aria-label="Ниже"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeletePhoto(img.id)}
                    className="border border-white/[0.08] p-1 text-[#9B9BA4] hover:border-red-500/40 hover:text-red-300"
                    aria-label="Удалить фото"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
