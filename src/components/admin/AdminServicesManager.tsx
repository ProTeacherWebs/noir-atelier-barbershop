"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, X } from "lucide-react";
import { formatDuration, formatUzs } from "@/lib/format";

interface CategoryRow {
  id: string;
  name: string;
  slug: string;
  sortOrder: number;
}

interface BarberSimple {
  id: string;
  name: string;
  grade: string;
  isActive: boolean;
}

interface ServiceRow {
  id: string;
  categoryId: string;
  category: CategoryRow;
  name: string;
  slug: string;
  description: string;
  includes: string[];
  durationMin: number;
  priceUzs: number;
  isPopular: boolean;
  isActive: boolean;
  sortOrder: number;
  barberServices: Array<{
    barberId: string;
    customPriceUzs: number | null;
    customDurationMin: number | null;
  }>;
}

interface AssignmentDraft {
  enabled: boolean;
  customPriceUzs: string;
  customDurationMin: string;
}

export function AdminServicesManager() {
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [services, setServices] = useState<ServiceRow[]>([]);
  const [barbers, setBarbers] = useState<BarberSimple[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [catName, setCatName] = useState("");
  const [catSlug, setCatSlug] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    categoryId: "",
    name: "",
    slug: "",
    description: "",
    includesText: "",
    durationMin: 60,
    priceUzs: 200000,
    isPopular: false,
    isActive: true,
    sortOrder: 0,
  });
  const [assignments, setAssignments] = useState<Record<string, AssignmentDraft>>(
    {}
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/services", { cache: "no-store" });
      const json = (await res.json()) as {
        categories?: CategoryRow[];
        services?: ServiceRow[];
        barbers?: BarberSimple[];
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || "Ошибка загрузки");
      setCategories(json.categories ?? []);
      setServices(json.services ?? []);
      setBarbers(json.barbers ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка загрузки");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim() || !catSlug.trim()) return;
    setError(null);
    const res = await fetch("/api/admin/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: catName.trim(),
        slug: catSlug.trim(),
        sortOrder: categories.length + 1,
      }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(json.error || "Ошибка создания категории");
      return;
    }
    setCatName("");
    setCatSlug("");
    setNotice("Категория добавлена");
    await loadData();
  };

  const openCreateService = () => {
    setEditingId(null);
    setForm({
      categoryId: categories[0]?.id ?? "",
      name: "",
      slug: "",
      description: "",
      includesText: "",
      durationMin: 60,
      priceUzs: 200000,
      isPopular: false,
      isActive: true,
      sortOrder: services.length + 1,
    });
    const initial: Record<string, AssignmentDraft> = {};
    for (const b of barbers) {
      initial[b.id] = {
        enabled: true,
        customPriceUzs: "",
        customDurationMin: "",
      };
    }
    setAssignments(initial);
    setModalOpen(true);
  };

  const openEditService = (srv: ServiceRow) => {
    setEditingId(srv.id);
    setForm({
      categoryId: srv.categoryId,
      name: srv.name,
      slug: srv.slug,
      description: srv.description,
      includesText: srv.includes.join("\n"),
      durationMin: srv.durationMin,
      priceUzs: srv.priceUzs,
      isPopular: srv.isPopular,
      isActive: srv.isActive,
      sortOrder: srv.sortOrder,
    });
    const initial: Record<string, AssignmentDraft> = {};
    for (const b of barbers) {
      const link = srv.barberServices.find((bs) => bs.barberId === b.id);
      initial[b.id] = {
        enabled: Boolean(link),
        customPriceUzs: link?.customPriceUzs ? String(link.customPriceUzs) : "",
        customDurationMin: link?.customDurationMin
          ? String(link.customDurationMin)
          : "",
      };
    }
    setAssignments(initial);
    setModalOpen(true);
  };

  const handleSaveService = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const barberAssignments = Object.entries(assignments)
      .filter(([, draft]) => draft.enabled)
      .map(([barberId, draft]) => ({
        barberId,
        customPriceUzs: draft.customPriceUzs
          ? Number(draft.customPriceUzs)
          : null,
        customDurationMin: draft.customDurationMin
          ? Number(draft.customDurationMin)
          : null,
      }));

    const payload = {
      categoryId: form.categoryId,
      name: form.name,
      slug: form.slug,
      description: form.description,
      includes: form.includesText
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
      durationMin: Number(form.durationMin),
      priceUzs: Number(form.priceUzs),
      isPopular: form.isPopular,
      isActive: form.isActive,
      sortOrder: Number(form.sortOrder),
      barberAssignments,
    };

    const url = editingId
      ? `/api/admin/services/${editingId}`
      : "/api/admin/services";
    const res = await fetch(url, {
      method: editingId ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(json.error || "Ошибка сохранения услуги");
      return;
    }

    setModalOpen(false);
    setNotice(editingId ? "Услуга обновлена" : "Услуга создана");
    await loadData();
  };

  const handleDeleteService = async (srv: ServiceRow) => {
    if (!window.confirm(`Удалить или скрыть услугу «${srv.name}»?`)) return;
    const res = await fetch(`/api/admin/services/${srv.id}`, {
      method: "DELETE",
    });
    const json = (await res.json()) as { message?: string; error?: string };
    if (!res.ok) {
      setError(json.error || "Ошибка удаления");
      return;
    }
    setNotice(json.message || "Услуга удалена");
    await loadData();
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono-tech text-[11px] uppercase tracking-[0.2em] text-[#C8A26A]">
            Прайс-лист
          </p>
          <h1 className="mt-2 font-editorial text-4xl text-[#F4F1EA]">
            Услуги и категории
          </h1>
        </div>
        <button
          type="button"
          onClick={openCreateService}
          className="inline-flex items-center gap-2 bg-[#C8A26A] px-5 py-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#09090B] hover:bg-[#F4F1EA]"
        >
          <Plus className="h-4 w-4" />
          Добавить услугу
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

      {/* Categories Strip */}
      <div className="border border-white/[0.08] bg-[#111114] p-5">
        <p className="mb-3 font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#C8A26A]">
          Категории ({categories.length})
        </p>
        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <span
              key={cat.id}
              className="border border-white/[0.1] bg-[#09090B] px-3 py-1.5 text-xs text-[#F4F1EA]"
            >
              {cat.name}{" "}
              <span className="font-mono-tech text-[10px] text-[#9B9BA4]">
                ({cat.slug})
              </span>
            </span>
          ))}
        </div>

        <form onSubmit={handleAddCategory} className="mt-4 flex flex-wrap gap-2">
          <input
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
            placeholder="Новая категория"
            className="border border-white/[0.12] bg-[#09090B] px-3 py-2 text-xs text-[#F4F1EA]"
          />
          <input
            value={catSlug}
            onChange={(e) => setCatSlug(e.target.value)}
            placeholder="slug-category"
            className="border border-white/[0.12] bg-[#09090B] px-3 py-2 font-mono-tech text-xs text-[#F4F1EA]"
          />
          <button
            type="submit"
            className="border border-[#C8A26A]/60 px-4 py-2 text-[11px] uppercase tracking-[0.14em] text-[#C8A26A] hover:bg-[#C8A26A] hover:text-[#09090B]"
          >
            Добавить категорию
          </button>
        </form>
      </div>

      {/* Services Table */}
      <div className="overflow-x-auto border border-white/[0.08] bg-[#111114]">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-white/[0.08] font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#9B9BA4]">
            <tr>
              <th className="px-4 py-3">Услуга</th>
              <th className="px-4 py-3">Категория</th>
              <th className="px-4 py-3">Время</th>
              <th className="px-4 py-3">Базовая цена</th>
              <th className="px-4 py-3">Мастера</th>
              <th className="px-4 py-3">Статус</th>
              <th className="px-4 py-3 text-right">Действия</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.06]">
            {loading ? (
              <tr>
                <td colSpan={7} className="p-6 text-center text-xs text-[#9B9BA4]">
                  Загрузка...
                </td>
              </tr>
            ) : (
              services.map((srv) => (
                <tr key={srv.id} className="hover:bg-white/[0.02]">
                  <td className="px-4 py-3.5">
                    <p className="font-medium text-[#F4F1EA]">{srv.name}</p>
                    <p className="font-mono-tech text-[10px] text-[#9B9BA4]">
                      /{srv.slug} {srv.isPopular ? "· популярная" : ""}
                    </p>
                  </td>
                  <td className="px-4 py-3.5 text-xs text-[#9B9BA4]">
                    {srv.category.name}
                  </td>
                  <td className="px-4 py-3.5 font-mono-tech text-xs text-[#F4F1EA]">
                    {formatDuration(srv.durationMin)}
                  </td>
                  <td className="px-4 py-3.5 font-mono-tech text-xs text-[#C8A26A]">
                    {formatUzs(srv.priceUzs)}
                  </td>
                  <td className="px-4 py-3.5 font-mono-tech text-xs text-[#9B9BA4]">
                    {srv.barberServices.length}
                  </td>
                  <td className="px-4 py-3.5">
                    <span
                      className={`font-mono-tech text-[10px] uppercase ${
                        srv.isActive ? "text-emerald-300" : "text-[#9B9BA4]"
                      }`}
                    >
                      {srv.isActive ? "Активна" : "Скрыта"}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <div className="inline-flex gap-2">
                      <button
                        type="button"
                        onClick={() => openEditService(srv)}
                        className="border border-white/[0.12] px-2.5 py-1 text-[10px] uppercase text-[#F4F1EA] hover:border-[#C8A26A]"
                      >
                        Изм.
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteService(srv)}
                        className="border border-white/[0.08] px-2.5 py-1 text-[10px] uppercase text-[#9B9BA4] hover:border-red-500/40 hover:text-red-300"
                      >
                        Удал.
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Create/Edit Service Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSaveService}
            className="max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto border border-white/[0.12] bg-[#111114] p-6 sm:p-8"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-editorial text-3xl text-[#F4F1EA]">
                {editingId ? "Редактировать услугу" : "Новая услуга"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-[#9B9BA4] hover:text-[#F4F1EA]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-mono-tech text-[10px] uppercase text-[#9B9BA4]">
                  Название *
                </label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full border border-white/[0.12] bg-[#09090B] px-3 py-2 text-sm text-[#F4F1EA]"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono-tech text-[10px] uppercase text-[#9B9BA4]">
                  Slug *
                </label>
                <input
                  required
                  value={form.slug}
                  onChange={(e) => setForm({ ...form, slug: e.target.value })}
                  className="w-full border border-white/[0.12] bg-[#09090B] px-3 py-2 font-mono-tech text-sm text-[#F4F1EA]"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono-tech text-[10px] uppercase text-[#9B9BA4]">
                  Категория *
                </label>
                <select
                  required
                  value={form.categoryId}
                  onChange={(e) =>
                    setForm({ ...form, categoryId: e.target.value })
                  }
                  className="w-full border border-white/[0.12] bg-[#09090B] px-3 py-2 text-sm text-[#F4F1EA]"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block font-mono-tech text-[10px] uppercase text-[#9B9BA4]">
                    Мин
                  </label>
                  <input
                    type="number"
                    min={5}
                    value={form.durationMin}
                    onChange={(e) =>
                      setForm({ ...form, durationMin: Number(e.target.value) })
                    }
                    className="w-full border border-white/[0.12] bg-[#09090B] px-3 py-2 font-mono-tech text-sm text-[#F4F1EA]"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono-tech text-[10px] uppercase text-[#9B9BA4]">
                    UZS
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={5000}
                    value={form.priceUzs}
                    onChange={(e) =>
                      setForm({ ...form, priceUzs: Number(e.target.value) })
                    }
                    className="w-full border border-white/[0.12] bg-[#09090B] px-3 py-2 font-mono-tech text-sm text-[#F4F1EA]"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="mb-1 block font-mono-tech text-[10px] uppercase text-[#9B9BA4]">
                Описание
              </label>
              <textarea
                rows={2}
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                className="w-full border border-white/[0.12] bg-[#09090B] px-3 py-2 text-sm text-[#F4F1EA]"
              />
            </div>

            <div>
              <label className="mb-1 block font-mono-tech text-[10px] uppercase text-[#9B9BA4]">
                Что входит (по одному пункту на строку)
              </label>
              <textarea
                rows={3}
                value={form.includesText}
                onChange={(e) =>
                  setForm({ ...form, includesText: e.target.value })
                }
                className="w-full border border-white/[0.12] bg-[#09090B] px-3 py-2 text-xs text-[#F4F1EA]"
              />
            </div>

            <div className="flex flex-wrap gap-6">
              <label className="flex items-center gap-2 text-xs text-[#F4F1EA]">
                <input
                  type="checkbox"
                  checked={form.isPopular}
                  onChange={(e) =>
                    setForm({ ...form, isPopular: e.target.checked })
                  }
                />
                Популярная (на главной)
              </label>
              <label className="flex items-center gap-2 text-xs text-[#F4F1EA]">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) =>
                    setForm({ ...form, isActive: e.target.checked })
                  }
                />
                Активна
              </label>
            </div>

            {/* Barber Assignments */}
            <div className="hairline-t space-y-2 pt-4">
              <p className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#C8A26A]">
                Привязка мастеров и индивидуальные цены/время
              </p>
              <div className="space-y-2">
                {barbers.map((b) => {
                  const draft = assignments[b.id] ?? {
                    enabled: false,
                    customPriceUzs: "",
                    customDurationMin: "",
                  };
                  return (
                    <div
                      key={b.id}
                      className="grid grid-cols-1 items-center gap-2 border border-white/[0.06] bg-[#09090B] p-2.5 sm:grid-cols-12"
                    >
                      <label className="flex items-center gap-2 text-xs text-[#F4F1EA] sm:col-span-6">
                        <input
                          type="checkbox"
                          checked={draft.enabled}
                          onChange={(e) =>
                            setAssignments((prev) => ({
                              ...prev,
                              [b.id]: { ...draft, enabled: e.target.checked },
                            }))
                          }
                        />
                        <span>{b.name}</span>
                        <span className="font-mono-tech text-[10px] text-[#9B9BA4]">
                          {b.grade}
                        </span>
                      </label>
                      <input
                        type="number"
                        disabled={!draft.enabled}
                        placeholder="Цена UZS"
                        value={draft.customPriceUzs}
                        onChange={(e) =>
                          setAssignments((prev) => ({
                            ...prev,
                            [b.id]: {
                              ...draft,
                              customPriceUzs: e.target.value,
                            },
                          }))
                        }
                        className="border border-white/[0.1] bg-[#111114] px-2 py-1 font-mono-tech text-xs text-[#F4F1EA] disabled:opacity-40 sm:col-span-3"
                      />
                      <input
                        type="number"
                        disabled={!draft.enabled}
                        placeholder="Мин"
                        value={draft.customDurationMin}
                        onChange={(e) =>
                          setAssignments((prev) => ({
                            ...prev,
                            [b.id]: {
                              ...draft,
                              customDurationMin: e.target.value,
                            },
                          }))
                        }
                        className="border border-white/[0.1] bg-[#111114] px-2 py-1 font-mono-tech text-xs text-[#F4F1EA] disabled:opacity-40 sm:col-span-3"
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="border border-white/[0.12] px-5 py-2.5 text-xs uppercase text-[#9B9BA4]"
              >
                Отмена
              </button>
              <button
                type="submit"
                className="bg-[#C8A26A] px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#09090B]"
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
