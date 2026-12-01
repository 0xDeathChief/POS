
"use client";

import toast from "react-hot-toast";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import {
  Package,
  Plus,
  ShoppingCart,
  Search,
  RefreshCw,
  AlertTriangle,
  Boxes,
  Wallet,
  X,
  Trash2,
  ArrowUpRight,
  PackagePlus,
  Layers3,
  CheckCircle2,
  FileText,
  Tag,
  Ruler,
  CircleDollarSign,
} from "lucide-react";

type Material = {
  id: number;
  materialName: string;
  materialCode: string | null;
  category: string | null;
  unit: string;
  currentStock: number;
  minimumStock: number;
  averageCost: number;
  notes: string | null;
  isActive?: number;
};

const emptyForm = {
  materialName: "",
  materialCode: "",
  category: "",
  unit: "pcs",
  currentStock: "0",
  minimumStock: "0",
  averageCost: "0",
  notes: "",
};

const inputClass =
  "w-full rounded-xl border border-white/10 bg-[#080f1e] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/10";

const money = (value: number) =>
  `৳${value.toLocaleString("en-BD", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

async function getResponseData(response: Response) {
  return response.json().catch(() => ({}));
}

export default function MaterialsClient() {
  const [materials, setMaterials] = useState<Material[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 300);

    return () => window.clearTimeout(timer);
  }, [search]);

  const loadMaterials = useCallback(async (signal?: AbortSignal) => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(
        `/api/materials?q=${encodeURIComponent(debouncedSearch)}`,
        { cache: "no-store", signal },
      );

      const data = await getResponseData(response);

      if (!response.ok) {
        throw new Error(
          data.error || data.message || "Failed to load materials.",
        );
      }

      setMaterials(Array.isArray(data) ? data : data.materials || []);
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;

      const message =
        err instanceof Error ? err.message : "Something went wrong.";

      setError(message);

      if (!signal?.aborted) toast.error(message);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [debouncedSearch]);

  useEffect(() => {
    const controller = new AbortController();
    loadMaterials(controller.signal);
    return () => controller.abort();
  }, [loadMaterials]);

  function updateField(field: keyof typeof emptyForm, value: string) {
    setForm((previous) => ({ ...previous, [field]: value }));
  }

  function resetForm() {
    setForm(emptyForm);
    setShowForm(false);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving) return;

    const materialName = form.materialName.trim();
    const currentStock = Number(form.currentStock);
    const minimumStock = Number(form.minimumStock);
    const averageCost = Number(form.averageCost);

    if (!materialName) {
      toast.error("Please enter a material name.");
      return;
    }

    if (
      !Number.isFinite(currentStock) ||
      !Number.isFinite(minimumStock) ||
      !Number.isFinite(averageCost) ||
      currentStock < 0 ||
      minimumStock < 0 ||
      averageCost < 0
    ) {
      toast.error("Stock quantities and average cost cannot be negative or invalid.");
      return;
    }

    const loadingToast = toast.loading("Creating material...");

    try {
      setSaving(true);
      setError("");

      const response = await fetch("/api/materials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          materialName,
          materialCode: form.materialCode.trim(),
          category: form.category.trim(),
          notes: form.notes.trim(),
          currentStock,
          minimumStock,
          averageCost,
        }),
      });

      const data = await getResponseData(response);

      if (!response.ok) {
        throw new Error(data.error || data.message || "Could not create material.");
      }

      resetForm();
      toast.dismiss(loadingToast);
      toast.success(`${materialName} has been added successfully.`);
      await loadMaterials();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Something went wrong.";

      setError(message);
      toast.dismiss(loadingToast);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete(material: Material) {
    if (deletingId !== null) return;

    setDeletingId(material.id);
    const loadingToast = toast.loading("Deactivating material...");

    try {
      const response = await fetch(`/api/materials/${material.id}`, {
        method: "DELETE",
      });

      const data = await getResponseData(response);

      if (!response.ok) {
        throw new Error(data.error || data.message || "Could not deactivate material.");
      }

      setMaterials((previous) =>
        previous.filter((item) => item.id !== material.id),
      );

      toast.dismiss(loadingToast);
      toast.success(`${material.materialName} has been deactivated.`);
    } catch (err) {
      toast.dismiss(loadingToast);
      toast.error(
        err instanceof Error ? err.message : "Could not deactivate material.",
      );
    } finally {
      setDeletingId(null);
    }
  }

  function handleDelete(material: Material) {
    if (deletingId !== null) return;

    toast.custom(
      (t) => (
        <div
          className={`w-full max-w-sm rounded-2xl border border-red-400/20 bg-[#101b30] p-5 text-white shadow-2xl shadow-black/50 transition-all duration-300 ${
            t.visible
              ? "translate-y-0 scale-100 opacity-100"
              : "-translate-y-2 scale-95 opacity-0"
          }`}
        >
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-500/10 text-red-400">
              <AlertTriangle size={21} />
            </div>

            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-bold">Deactivate material?</h3>
              <p className="mt-1 text-sm leading-5 text-slate-400">
                Are you sure you want to deactivate{" "}
                <span className="font-semibold text-white">
                  {material.materialName}
                </span>
                ?
              </p>
              <p className="mt-2 text-xs text-slate-500">
                This material will be deactivated, not permanently deleted.
              </p>
            </div>
          </div>

          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => toast.dismiss(t.id)}
              className="rounded-xl border border-white/10 px-4 py-2.5 text-sm font-semibold text-slate-300 hover:bg-white/5"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                toast.dismiss(t.id);
                void confirmDelete(material);
              }}
              className="rounded-xl bg-red-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-400"
            >
              Yes, Deactivate
            </button>
          </div>
        </div>
      ),
      { duration: Infinity, position: "top-center" },
    );
  }

  const summary = useMemo(() => {
    return materials.reduce(
      (result, material) => {
        const stock = Number(material.currentStock) || 0;
        const minimum = Number(material.minimumStock) || 0;
        const cost = Number(material.averageCost) || 0;

        result.total += 1;
        result.stockValue += stock * cost;

        if (stock <= minimum) result.lowStock += 1;

        return result;
      },
      { total: 0, lowStock: 0, stockValue: 0 },
    );
  }, [materials]);

  const stockHealth =
    summary.total > 0
      ? Math.round(((summary.total - summary.lowStock) / summary.total) * 100)
      : 0;

  return (
    <main className="min-h-screen bg-[#080f1e] p-4 text-white sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-7">

        {/* Header */}
        <section className="relative overflow-hidden rounded-3xl border border-cyan-400/15 bg-gradient-to-br from-[#102541] via-[#0d1b31] to-[#080f1e] p-6 shadow-2xl shadow-black/20 md:p-8">
          <div className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full bg-cyan-400/10 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-28 left-1/3 h-60 w-60 rounded-full bg-blue-500/10 blur-3xl" />

          <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div>
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-cyan-400/20 bg-cyan-400/10 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-cyan-300">
                <Package size={14} />
                Inventory Management
              </div>

              <h1 className="text-3xl font-black tracking-tight md:text-4xl">
                Materials <span className="text-cyan-400">Inventory</span>
              </h1>

              <p className="mt-2 max-w-xl text-sm leading-6 text-slate-400 md:text-base">
                Monitor material quantities, manage costs, and keep your project supplies organized.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                href="/materials/purchases"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-cyan-400/30 bg-cyan-400/10 px-5 py-3 text-sm font-bold text-cyan-300 transition hover:border-cyan-300/60 hover:bg-cyan-400/20"
              >
                <ShoppingCart size={18} />
                Purchase Materials
                <ArrowUpRight size={15} />
              </Link>

              <button
                type="button"
                onClick={() => setShowForm((previous) => !previous)}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-500 px-5 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-cyan-500/20 transition hover:bg-cyan-400"
              >
                {showForm ? <X size={18} /> : <Plus size={18} />}
                {showForm ? "Close Form" : "Add Material"}
              </button>
            </div>
          </div>

          <div className="relative mt-7 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-white/10 pt-5 text-xs text-slate-400">
            <span className="inline-flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              Inventory tracking active
            </span>
            <span className="inline-flex items-center gap-2">
              <Layers3 size={14} className="text-cyan-400" />
              {summary.total} materials currently listed
            </span>
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 size={14} className="text-emerald-400" />
              {stockHealth}% stock health
            </span>
          </div>
        </section>

        {/* Error */}
        {error && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError("")}
              aria-label="Dismiss error"
              className="text-red-300 hover:text-white"
            >
              <X size={18} />
            </button>
          </div>
        )}

        {/* Summary Cards */}
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.07] to-white/[0.02] p-5 transition hover:border-cyan-400/30">
            <div className="flex items-center justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-400/10 text-cyan-400">
                <Package size={21} />
              </div>
              <span className="text-xs font-medium text-slate-500">ALL ITEMS</span>
            </div>
            <p className="mt-5 text-sm text-slate-400">Total Materials</p>
            <p className="mt-1 text-3xl font-black tabular-nums">{summary.total}</p>
            <p className="mt-2 text-xs text-slate-500">Materials in current list</p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.07] to-white/[0.02] p-5 transition hover:border-amber-400/30">
            <div className="flex items-center justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-400/10 text-amber-400">
                <AlertTriangle size={21} />
              </div>
              <span className="text-xs font-medium text-slate-500">ATTENTION</span>
            </div>
            <p className="mt-5 text-sm text-slate-400">Low Stock Items</p>
            <p className="mt-1 text-3xl font-black tabular-nums text-amber-400">
              {summary.lowStock}
            </p>
            <p className="mt-2 text-xs text-slate-500">At or below minimum level</p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.07] to-white/[0.02] p-5 transition hover:border-emerald-400/30">
            <div className="flex items-center justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-400/10 text-emerald-400">
                <Boxes size={21} />
              </div>
              <span className="text-xs font-medium text-slate-500">HEALTH</span>
            </div>
            <p className="mt-5 text-sm text-slate-400">Stock Health</p>
            <p className="mt-1 text-3xl font-black tabular-nums text-emerald-400">
              {stockHealth}%
            </p>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-emerald-400 transition-all"
                style={{ width: `${stockHealth}%` }}
              />
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.07] to-white/[0.02] p-5 transition hover:border-blue-400/30">
            <div className="flex items-center justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-400/10 text-blue-400">
                <Wallet size={21} />
              </div>
              <span className="text-xs font-medium text-slate-500">VALUATION</span>
            </div>
            <p className="mt-5 text-sm text-slate-400">Total Stock Value</p>
            <p className="mt-1 text-2xl font-black tabular-nums text-blue-300">
              {money(summary.stockValue)}
            </p>
            <p className="mt-2 text-xs text-slate-500">Based on average cost</p>
          </div>
        </section>

        {/* Add Material Form */}
        {showForm && (
          <section className="overflow-hidden rounded-2xl border border-cyan-400/20 bg-[#101b30] shadow-xl shadow-black/20">
            <div className="flex items-center justify-between border-b border-white/10 bg-cyan-400/[0.04] p-5 md:px-7">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-400/10 text-cyan-400">
                  <PackagePlus size={21} />
                </div>
                <div>
                  <h2 className="text-lg font-bold">Create New Material</h2>
                  <p className="mt-1 text-xs text-slate-400">
                    Add material details and opening stock
                  </p>
                </div>
              </div>
              <span className="rounded-lg border border-cyan-400/20 bg-cyan-400/10 px-3 py-1.5 text-xs font-bold text-cyan-300">
                NEW ITEM
              </span>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6 p-5 md:p-7">
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-300">
                    Material Name *
                  </label>
                  <input
                    required
                    maxLength={150}
                    value={form.materialName}
                    onChange={(e) => updateField("materialName", e.target.value)}
                    placeholder="e.g. GI Sheet"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-300">
                    Material Code
                  </label>
                  <input
                    maxLength={50}
                    value={form.materialCode}
                    onChange={(e) => updateField("materialCode", e.target.value)}
                    placeholder="e.g. MAT-001"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-300">
                    Category
                  </label>
                  <input
                    maxLength={100}
                    value={form.category}
                    onChange={(e) => updateField("category", e.target.value)}
                    placeholder="e.g. Sheet Metal"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-300">
                    Unit *
                  </label>
                  <select
                    required
                    value={form.unit}
                    onChange={(e) => updateField("unit", e.target.value)}
                    className={inputClass}
                  >
                    <option value="pcs">Pieces (pcs)</option>
                    <option value="sq.ft">Square Feet (sq.ft)</option>
                    <option value="sq.inch">Square Inch (sq.inch)</option>
                    <option value="kg">Kilogram (kg)</option>
                    <option value="meter">Meter</option>
                    <option value="feet">Feet</option>
                    <option value="liter">Liter</option>
                    <option value="roll">Roll</option>
                    <option value="box">Box</option>
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-300">
                    Opening Stock
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.001"
                    value={form.currentStock}
                    onChange={(e) => updateField("currentStock", e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-300">
                    Minimum Stock
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.001"
                    value={form.minimumStock}
                    onChange={(e) => updateField("minimumStock", e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-300">
                    Average Cost (৳)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.averageCost}
                    onChange={(e) => updateField("averageCost", e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-2 block text-sm font-medium text-slate-300">
                    Notes
                  </label>
                  <input
                    maxLength={500}
                    value={form.notes}
                    onChange={(e) => updateField("notes", e.target.value)}
                    placeholder="Optional notes about this material"
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="flex flex-wrap justify-end gap-3 border-t border-white/10 pt-5">
                <button
                  type="button"
                  disabled={saving}
                  onClick={resetForm}
                  className="rounded-xl border border-white/10 px-5 py-3 text-sm font-semibold text-slate-300 transition hover:bg-white/5 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-6 py-3 text-sm font-bold text-slate-950 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving ? (
                    <>
                      <RefreshCw size={16} className="animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Plus size={17} />
                      Save Material
                    </>
                  )}
                </button>
              </div>
            </form>
          </section>
        )}

        {/* Material List */}
        <section className="overflow-hidden rounded-2xl border border-white/10 bg-[#0d182b] shadow-xl shadow-black/10">
          <div className="flex flex-col justify-between gap-4 border-b border-white/10 p-5 md:flex-row md:items-center md:p-6">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold">Material Inventory</h2>
                <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-semibold text-slate-400">
                  {materials.length}
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-400">
                View material details, stock levels, and average costs.
              </p>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative w-full sm:w-72">
                <Search
                  size={17}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
                />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, code or category..."
                  className={`${inputClass} pl-10 pr-10`}
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    aria-label="Clear search"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
                  >
                    <X size={16} />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => loadMaterials()}
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 px-4 py-3 text-sm font-semibold text-slate-300 transition hover:border-cyan-400/30 hover:bg-cyan-400/5 hover:text-cyan-300 disabled:opacity-50"
              >
                <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
                Refresh
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[1050px] text-left text-sm">
              <thead className="bg-white/[0.035] text-[11px] uppercase tracking-widest text-slate-500">
                <tr>
                  <th className="px-6 py-4">Material</th>
                  <th className="px-5 py-4">Code</th>
                  <th className="px-5 py-4">Category</th>
                  <th className="px-5 py-4">Available Stock</th>
                  <th className="px-5 py-4">Unit</th>
                  <th className="px-5 py-4">Average Cost</th>
                  <th className="px-5 py-4">Stock Status</th>
                  <th className="px-5 py-4 text-right">Action</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-white/[0.06]">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="px-5 py-16 text-center text-slate-400">
                      <span className="inline-flex items-center gap-3">
                        <RefreshCw size={19} className="animate-spin text-cyan-400" />
                        Loading materials...
                      </span>
                    </td>
                  </tr>
                ) : materials.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-5 py-16 text-center">
                      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-slate-500">
                        <Package size={29} />
                      </div>
                      <p className="mt-4 font-semibold text-slate-300">
                        {debouncedSearch
                          ? "No matching materials found"
                          : "Your material inventory is empty"}
                      </p>
                      <p className="mt-1 text-sm text-slate-500">
                        {debouncedSearch
                          ? "Try another name, code, or category."
                          : "Add your first material to start tracking inventory."}
                      </p>
                      {!debouncedSearch && (
                        <button
                          type="button"
                          onClick={() => setShowForm(true)}
                          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-cyan-500/10 px-4 py-2.5 text-sm font-bold text-cyan-300 hover:bg-cyan-500/20"
                        >
                          <Plus size={16} />
                          Add First Material
                        </button>
                      )}
                    </td>
                  </tr>
                ) : (
                  materials.map((material) => {
                    const stock = Number(material.currentStock) || 0;
                    const minimum = Number(material.minimumStock) || 0;
                    const isLow = stock <= minimum;

                    return (
                      <tr
                        key={material.id}
                        className="group transition-colors hover:bg-cyan-400/[0.025]"
                      >
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cyan-400/10 bg-cyan-400/[0.07] text-cyan-300">
                              <Package size={18} />
                            </div>
                            <div>
                              <Link
                                href={`/materials/${material.id}`}
                                className="font-semibold text-white transition hover:text-cyan-300"
                              >
                                {material.materialName}
                              </Link>
                              <p className="mt-1 text-xs text-slate-500">
                                Material #{material.id}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-5 py-4 font-mono text-xs text-slate-400">
                          {material.materialCode || "—"}
                        </td>

                        <td className="px-5 py-4 text-slate-400">
                          {material.category || "—"}
                        </td>

                        <td className="px-5 py-4">
                          <span className="font-bold tabular-nums text-white">
                            {stock.toLocaleString("en-BD")}
                          </span>
                          <p className="mt-1 text-xs text-slate-500">
                            Minimum: {minimum.toLocaleString("en-BD")}
                          </p>
                        </td>

                        <td className="px-5 py-4">
                          <span className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-xs font-semibold text-slate-300">
                            {material.unit}
                          </span>
                        </td>

                        <td className="px-5 py-4 font-semibold tabular-nums text-slate-300">
                          {money(Number(material.averageCost) || 0)}
                        </td>

                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold ${
                              isLow
                                ? "border-amber-400/20 bg-amber-400/10 text-amber-300"
                                : "border-emerald-400/20 bg-emerald-400/10 text-emerald-300"
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                isLow ? "bg-amber-400" : "bg-emerald-400"
                              }`}
                            />
                            {isLow ? "Low Stock" : "In Stock"}
                          </span>
                        </td>

                        <td className="px-5 py-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleDelete(material)}
                            disabled={deletingId !== null}
                            title="Deactivate material"
                            className="inline-flex items-center gap-2 rounded-lg border border-red-500/20 px-3 py-2 text-xs font-semibold text-red-400 transition hover:border-red-500/40 hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <Trash2 size={14} />
                            {deletingId === material.id ? "Working..." : "Deactivate"}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {!loading && materials.length > 0 && (
            <div className="flex flex-col justify-between gap-2 border-t border-white/10 px-6 py-4 text-xs text-slate-500 sm:flex-row sm:items-center">
              <p>
                Showing{" "}
                <span className="font-semibold text-slate-300">
                  {materials.length}
                </span>{" "}
                materials
              </p>
              <p className="inline-flex items-center gap-1.5">
                <CircleDollarSign size={13} />
                Stock valuation uses average cost
              </p>
            </div>
          )}
        </section>

        {/* Footer */}
        <footer className="flex flex-col items-center justify-between gap-2 pb-2 text-xs text-slate-600 sm:flex-row">
          <p>AirDesk · Materials & Inventory Management</p>
          <p>Track stock. Control costs. Manage smarter.</p>
        </footer>
      </div>
    </main>
  );
}
