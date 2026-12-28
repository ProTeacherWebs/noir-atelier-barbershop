"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { Plus, Trash2, Upload, X } from "lucide-react";

interface PortfolioImg {
  id: string;
  imageUrl: string;
  caption: string | null;
  sortOrder: number;
}

interface AdminBarber {
  id: string;
  slug: string;
  name: string;
  grade: string;
  experienceYears: number;
  bio: string;
  approach: string;
  specialties: string[];
  avatarUrl: string;
  telegramChatId: string | null;
  sortOrder: number;
  isActive: boolean;
  user: { id: string; email: string; isActive: boolean } | null;
  portfolio: PortfolioImg[];
  _count?: { bookings: number; reviews: number };
}

interface BarberFormState {
  id?: string;
  name: string;
  slug: string;
  grade: string;
  experienceYears: number;
  bio: string;
  approach: string;
  specialtiesText: string;
  avatarUrl: string;
  telegramChatId: string;
  sortOrder: number;
  isActive: boolean;
  email: string;
  password: string;
}

const EMPTY_FORM: BarberFormState = {
  name: "",
  slug: "",
  grade: "Senior Barber",
  experienceYears: 5,
  bio: "",
  approach: "",
  specialtiesText: "",
  avatarUrl: "/images/barber-timur.jpg",
  telegramChatId: "",
  sortOrder: 0,
  isActive: true,
  email: "",
  password: "",
};

export function AdminBarbersManager() {
  const [barbers, setBarbers] = useState<AdminBarber[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<BarberFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [portfolioBarber, setPortfolioBarber] = useState<AdminBarber | null>(
    null
  );
  const [newPhotoCaption, setNewPhotoCaption] = useState("");

  const loadBarbers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/barbers", { cache: "no-store" });
      const json = (await res.json()) as {
        barbers?: AdminBarber[];
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || "Ошибка загрузки");
      const list = json.barbers ?? [];
      setBarbers(list);
      if (portfolioBarber) {
        setPortfolioBarber(list.find((b) => b.id === portfolioBarber.id) ?? null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка загрузки");
    } finally {
      setLoading(false);
    }
  }, [portfolioBarber]);

  useEffect(() => {
    void loadBarbers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openCreate = () => {
    setForm({ ...EMPTY_FORM, sortOrder: barbers.length + 1 });
    setError(null);
    setNotice(null);
    setFormOpen(true);
  };

  const openEdit = (barber: AdminBarber) => {
    setForm({
      id: barber.id,
      name: barber.name,
      slug: barber.slug,
      grade: barber.grade,
      experienceYears: barber.experienceYears,
      bio: barber.bio,
      approach: barber.approach,
      specialtiesText: barber.specialties.join(", "),
      avatarUrl: barber.avatarUrl,
      telegramChatId: barber.telegramChatId ?? "",
      sortOrder: barber.sortOrder,
      isActive: barber.isActive,
      email: barber.user?.email ?? "",
      password: "",
    });
    setError(null);
    setNotice(null);
    setFormOpen(true);
  };

  const uploadImage = async (file: File): Promise<string | null> => {
    setUploading(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/uploads", { method: "POST", body: fd });
      const json = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !json.url) {
        throw new Error(json.error || "Ошибка загрузки файла");
      }
      return json.url;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка загрузки");
      return null;
    } finally {
      setUploading(false);
    }
  };

  const handleAvatarUpload = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const url = await uploadImage(file);
    if (url) setForm((prev) => ({ ...prev, avatarUrl: url }));
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);

    try {
      const specialties = form.specialtiesText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const payload = {
        name: form.name,
        slug: form.slug,
        grade: form.grade,
        experienceYears: Number(form.experienceYears),
        bio: form.bio,
        approach: form.approach,
        specialties,
        avatarUrl: form.avatarUrl,
        telegramChatId: form.telegramChatId || null,
        sortOrder: Number(form.sortOrder),
        isActive: form.isActive,
        email: form.email || undefined,
        password: form.password || undefined,
      };

      const url = form.id
        ? `/api/admin/barbers/${form.id}`
        : "/api/admin/barbers";
      const method = form.id ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Ошибка сохранения");

      setFormOpen(false);
      setNotice(form.id ? "Профиль мастера обновлён" : "Мастер добавлен");
      await loadBarbers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка сохранения");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (barber: AdminBarber) => {
    if (!window.confirm(`Удалить или деактивировать мастера «${barber.name}»?`)) {
      return;
    }
    setError(null);
    const res = await fetch(`/api/admin/barbers/${barber.id}`, {
      method: "DELETE",
    });
    const json = (await res.json()) as { error?: string; message?: string };
    if (!res.ok) {
      setError(json.error || "Не удалось удалить мастера");
      return;
    }
    setNotice(json.message || "Мастер удалён");
    await loadBarbers();
  };

  const handlePortfolioUpload = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    if (!portfolioBarber) return;
    const file = event.target.files?.[0];
    if (!file) return;
    const url = await uploadImage(file);
    if (!url) return;

    const res = await fetch(
      `/api/admin/barbers/${portfolioBarber.id}/portfolio`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageUrl: url,
          caption: newPhotoCaption.trim() || undefined,
        }),
      }
    );
    if (res.ok) {
      setNewPhotoCaption("");
      await loadBarbers();
    }
  };

  const handlePortfolioDelete = async (imageId: string) => {
    if (!portfolioBarber) return;
    await fetch(
      `/api/admin/barbers/${portfolioBarber.id}/portfolio?imageId=${encodeURIComponent(
        imageId
      )}`,
      { method: "DELETE" }
    );
    await loadBarbers();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono-tech text-[11px] uppercase tracking-[0.2em] text-[#C8A26A]">
            Управление командой
          </p>
          <h1 className="mt-2 font-editorial text-4xl text-[#F4F1EA]">
            Мастера ({barbers.length})
          </h1>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 bg-[#C8A26A] px-5 py-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#09090B] transition-colors hover:bg-[#F4F1EA]"
        >
          <Plus className="h-4 w-4" />
          Добавить мастера
        </button>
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

      {/* Barber Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-40 animate-pulse border border-white/[0.06] bg-[#111114]"
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {barbers.map((barber) => (
            <div
              key={barber.id}
              className="flex gap-4 border border-white/[0.08] bg-[#111114] p-5"
            >
              <div className="relative h-28 w-22 shrink-0 overflow-hidden border border-white/[0.08] bg-[#18181B]">
                <Image
                  src={barber.avatarUrl}
                  alt={barber.name}
                  fill
                  unoptimized
                  sizes="88px"
                  className="object-cover object-top"
                />
              </div>

              <div className="flex min-w-0 flex-1 flex-col justify-between">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#C8A26A]">
                      {barber.grade} · #{barber.sortOrder}
                    </span>
                    <span
                      className={`border px-2 py-0.5 font-mono-tech text-[10px] uppercase ${
                        barber.isActive
                          ? "border-emerald-500/40 text-emerald-300"
                          : "border-white/[0.12] text-[#9B9BA4]"
                      }`}
                    >
                      {barber.isActive ? "Активен" : "Скрыт"}
                    </span>
                  </div>
                  <p className="mt-1 truncate font-editorial text-2xl text-[#F4F1EA]">
                    {barber.name}
                  </p>
                  <p className="mt-0.5 truncate font-mono-tech text-[11px] text-[#9B9BA4]">
                    /{barber.slug} · {barber.user?.email || "без логина ЛК"}
                  </p>
                  {barber.telegramChatId && (
                    <p className="font-mono-tech text-[10px] text-[#9B9BA4]">
                      TG Chat ID: {barber.telegramChatId}
                    </p>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(barber)}
                    className="border border-white/[0.14] px-3 py-1.5 text-[10px] uppercase tracking-[0.14em] text-[#F4F1EA] hover:border-[#C8A26A] hover:text-[#C8A26A]"
                  >
                    Изменить
                  </button>
                  <button
                    type="button"
                    onClick={() => setPortfolioBarber(barber)}
                    className="border border-white/[0.14] px-3 py-1.5 text-[10px] uppercase tracking-[0.14em] text-[#F4F1EA] hover:border-[#C8A26A] hover:text-[#C8A26A]"
                  >
                    Портфолио ({barber.portfolio.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(barber)}
                    className="border border-white/[0.08] px-3 py-1.5 text-[10px] uppercase tracking-[0.14em] text-[#9B9BA4] hover:border-red-500/40 hover:text-red-300"
                  >
                    Удалить
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create/Edit Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSubmit}
            className="max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto border border-white/[0.12] bg-[#111114] p-6 sm:p-8"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-editorial text-3xl text-[#F4F1EA]">
                {form.id ? "Редактировать мастера" : "Новый мастер"}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="text-[#9B9BA4] hover:text-[#F4F1EA]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-mono-tech text-[10px] uppercase text-[#9B9BA4]">
                  Имя и фамилия *
                </label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full border border-white/[0.12] bg-[#09090B] px-3 py-2.5 text-sm text-[#F4F1EA]"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono-tech text-[10px] uppercase text-[#9B9BA4]">
                  Slug (URL) *
                </label>
                <input
                  required
                  value={form.slug}
                  onChange={(e) => setForm({ ...form, slug: e.target.value })}
                  placeholder="timur-karimov"
                  className="w-full border border-white/[0.12] bg-[#09090B] px-3 py-2.5 font-mono-tech text-sm text-[#F4F1EA]"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono-tech text-[10px] uppercase text-[#9B9BA4]">
                  Грейд
                </label>
                <input
                  value={form.grade}
                  onChange={(e) => setForm({ ...form, grade: e.target.value })}
                  className="w-full border border-white/[0.12] bg-[#09090B] px-3 py-2.5 text-sm text-[#F4F1EA]"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono-tech text-[10px] uppercase text-[#9B9BA4]">
                  Стаж (лет) / Порядок
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min={0}
                    value={form.experienceYears}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        experienceYears: Number(e.target.value),
                      })
                    }
                    className="w-full border border-white/[0.12] bg-[#09090B] px-3 py-2.5 font-mono-tech text-sm text-[#F4F1EA]"
                  />
                  <input
                    type="number"
                    min={0}
                    value={form.sortOrder}
                    onChange={(e) =>
                      setForm({ ...form, sortOrder: Number(e.target.value) })
                    }
                    className="w-full border border-white/[0.12] bg-[#09090B] px-3 py-2.5 font-mono-tech text-sm text-[#F4F1EA]"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="mb-1 block font-mono-tech text-[10px] uppercase text-[#9B9BA4]">
                Аватар (URL или загрузка)
              </label>
              <div className="flex flex-wrap gap-2">
                <input
                  value={form.avatarUrl}
                  onChange={(e) =>
                    setForm({ ...form, avatarUrl: e.target.value })
                  }
                  className="min-w-0 flex-1 border border-white/[0.12] bg-[#09090B] px-3 py-2.5 font-mono-tech text-xs text-[#F4F1EA]"
                />
                <label className="inline-flex cursor-pointer items-center gap-2 border border-[#C8A26A]/50 px-4 py-2.5 text-[11px] uppercase tracking-[0.14em] text-[#C8A26A] hover:bg-[#C8A26A]/10">
                  <Upload className="h-3.5 w-3.5" />
                  {uploading ? "..." : "Загрузить"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleAvatarUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <div>
              <label className="mb-1 block font-mono-tech text-[10px] uppercase text-[#9B9BA4]">
                Специализации (через запятую)
              </label>
              <input
                value={form.specialtiesText}
                onChange={(e) =>
                  setForm({ ...form, specialtiesText: e.target.value })
                }
                placeholder="Skin Fade, Классика, Опасная бритва"
                className="w-full border border-white/[0.12] bg-[#09090B] px-3 py-2.5 text-sm text-[#F4F1EA]"
              />
            </div>

            <div>
              <label className="mb-1 block font-mono-tech text-[10px] uppercase text-[#9B9BA4]">
                Биография
              </label>
              <textarea
                rows={2}
                value={form.bio}
                onChange={(e) => setForm({ ...form, bio: e.target.value })}
                className="w-full border border-white/[0.12] bg-[#09090B] px-3 py-2 text-sm text-[#F4F1EA]"
              />
            </div>

            <div>
              <label className="mb-1 block font-mono-tech text-[10px] uppercase text-[#9B9BA4]">
                Подход к работе
              </label>
              <textarea
                rows={2}
                value={form.approach}
                onChange={(e) => setForm({ ...form, approach: e.target.value })}
                className="w-full border border-white/[0.12] bg-[#09090B] px-3 py-2 text-sm text-[#F4F1EA]"
              />
            </div>

            <div className="hairline-t grid grid-cols-1 gap-4 pt-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block font-mono-tech text-[10px] uppercase text-[#9B9BA4]">
                  Email для ЛК
                </label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="barber@noiratelier.uz"
                  className="w-full border border-white/[0.12] bg-[#09090B] px-3 py-2 text-xs text-[#F4F1EA]"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono-tech text-[10px] uppercase text-[#9B9BA4]">
                  {form.id ? "Новый пароль" : "Пароль ЛК"}
                </label>
                <input
                  type="password"
                  value={form.password}
                  onChange={(e) =>
                    setForm({ ...form, password: e.target.value })
                  }
                  placeholder={form.id ? "Оставьте пустым" : "мин. 6 симв."}
                  className="w-full border border-white/[0.12] bg-[#09090B] px-3 py-2 text-xs text-[#F4F1EA]"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono-tech text-[10px] uppercase text-[#9B9BA4]">
                  Telegram Chat ID
                </label>
                <input
                  value={form.telegramChatId}
                  onChange={(e) =>
                    setForm({ ...form, telegramChatId: e.target.value })
                  }
                  placeholder="123456789"
                  className="w-full border border-white/[0.12] bg-[#09090B] px-3 py-2 font-mono-tech text-xs text-[#F4F1EA]"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-[#F4F1EA]">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) =>
                  setForm({ ...form, isActive: e.target.checked })
                }
              />
              Активен и виден на сайте
            </label>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="border border-white/[0.12] px-5 py-2.5 text-xs uppercase tracking-[0.14em] text-[#9B9BA4]"
              >
                Отмена
              </button>
              <button
                type="submit"
                disabled={saving}
                className="bg-[#C8A26A] px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#09090B] hover:bg-[#F4F1EA] disabled:opacity-60"
              >
                {saving ? "Сохраняем..." : "Сохранить"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Portfolio Modal */}
      {portfolioBarber && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-2xl space-y-5 overflow-y-auto border border-white/[0.12] bg-[#111114] p-6 sm:p-8">
            <div className="flex items-center justify-between">
              <h2 className="font-editorial text-3xl text-[#F4F1EA]">
                Портфолио: {portfolioBarber.name}
              </h2>
              <button
                type="button"
                onClick={() => setPortfolioBarber(null)}
                className="text-[#9B9BA4] hover:text-[#F4F1EA]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <input
                value={newPhotoCaption}
                onChange={(e) => setNewPhotoCaption(e.target.value)}
                placeholder="Подпись к фото..."
                className="min-w-0 flex-1 border border-white/[0.12] bg-[#09090B] px-3 py-2.5 text-xs text-[#F4F1EA]"
              />
              <label className="inline-flex cursor-pointer items-center gap-2 bg-[#C8A26A] px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#09090B]">
                <Upload className="h-3.5 w-3.5" />
                {uploading ? "Загрузка..." : "Добавить фото"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePortfolioUpload}
                  className="hidden"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {portfolioBarber.portfolio.map((img) => (
                <div
                  key={img.id}
                  className="group relative overflow-hidden border border-white/[0.08] bg-[#09090B]"
                >
                  <div className="relative aspect-[4/3] w-full">
                    <Image
                      src={img.imageUrl}
                      alt={img.caption || portfolioBarber.name}
                      fill
                      unoptimized
                      sizes="200px"
                      className="object-cover"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => handlePortfolioDelete(img.id)}
                    className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center bg-black/75 text-red-300 opacity-0 transition-opacity group-hover:opacity-100"
                    aria-label="Удалить фото"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                  {img.caption && (
                    <p className="truncate p-2 text-[11px] text-[#9B9BA4]">
                      {img.caption}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
