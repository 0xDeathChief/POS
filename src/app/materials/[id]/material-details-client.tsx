
"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowDownToLine,
  ArrowUpFromLine,
  RefreshCw,
  AlertTriangle,
  History,
  Package,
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

type Movement = {
  id: number;
  movementType: string;
  quantity: number;
  unit: string;
  unitCost: number;
  referenceType: string | null;
  referenceId: number | null;
  notes: string | null;
  createdAt: string;
};

const emptyAdjustment = {
  action: "IN",
  quantity: "",
  unitCost: "",
  notes: "",
};

export default function MaterialDetailsClient({
  materialId,
}: {
  materialId: string;
}) {
  const [material, setMaterial] = useState<Material | null>(null);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [adjustment, setAdjustment] = useState(emptyAdjustment);

  const money = (value: number) =>
    `৳${value.toLocaleString("en-BD", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  const loadDetails = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const [materialResponse, movementResponse] = await Promise.all([
        fetch(`/api/materials/${materialId}`, { cache: "no-store" }),
        fetch(`/api/materials/${materialId}/movements?page=${page}&limit=10`, {
          cache: "no-store",
        }),
      ]);

      const materialData = await materialResponse.json();
      const movementData = await movementResponse.json();

      if (!materialResponse.ok) {
        throw new Error(
          materialData.error || "Failed to load material details."
        );
      }

      if (!movementResponse.ok) {
        throw new Error(
          movementData.error || "Failed to load movement history."
        );
      }

      setMaterial(materialData.material || materialData);
      setMovements(
        Array.isArray(movementData)
          ? movementData
          : movementData.movements || []
      );
      setTotalPages(
        Math.max(1, Number(movementData.totalPages || 1))
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }, [materialId, page]);

  useEffect(() => {
    loadDetails();
  }, [loadDetails]);

  async function handleAdjustment(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const response = await fetch(`/api/materials/${materialId}/stock`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action: adjustment.action,
          quantity: Number(adjustment.quantity),
          unitCost:
            adjustment.unitCost === ""
              ? undefined
              : Number(adjustment.unitCost),
          notes: adjustment.notes,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Stock adjustment failed.");
      }

      setSuccess("Stock updated successfully.");
      setAdjustment(emptyAdjustment);
      await loadDetails();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading && !material) {
    return (
      <div className="p-8 text-center text-slate-400">
        Loading material details...
      </div>
    );
  }

  if (!material) {
    return (
      <div className="p-8">
        <p className="text-red-400">
          {error || "Material not found."}
        </p>
        <Link
          href="/materials"
          className="mt-4 inline-flex text-cyan-400 hover:underline"
        >
          Back to Materials
        </Link>
      </div>
    );
  }

  const stock = Number(material.currentStock);
  const minimumStock = Number(material.minimumStock);
  const averageCost = Number(material.averageCost);
  const isLowStock = stock <= minimumStock;

  return (
    <main className="space-y-7 p-1 text-white">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <Link
            href="/materials"
            className="mb-4 inline-flex items-center gap-2 text-sm text-slate-400 hover:text-cyan-400"
          >
            <ArrowLeft size={16} />
            Back to Materials
          </Link>

          <h1 className="text-3xl font-bold">
            {material.materialName}
          </h1>

          <p className="mt-2 text-sm text-slate-400">
            {material.materialCode || "No material code"} ·{" "}
            {material.category || "Uncategorized"}
          </p>
        </div>

        <span
          className={`w-fit rounded-full px-4 py-2 text-sm font-semibold ${
            isLowStock
              ? "bg-amber-400/10 text-amber-400"
              : "bg-emerald-400/10 text-emerald-400"
          }`}
        >
          {isLowStock ? "Low Stock" : "In Stock"}
        </span>
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
          {error}
        </div>
      )}

      {success && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-300">
          {success}
        </div>
      )}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
          <p className="text-sm text-slate-400">Current Stock</p>
          <p className="mt-3 text-3xl font-bold">
            {stock.toLocaleString("en-BD")}{" "}
            <span className="text-base text-slate-400">
              {material.unit}
            </span>
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
          <p className="text-sm text-slate-400">Minimum Stock</p>
          <p className="mt-3 text-3xl font-bold text-amber-400">
            {minimumStock.toLocaleString("en-BD")}
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
          <p className="text-sm text-slate-400">Average Cost</p>
          <p className="mt-3 text-2xl font-bold">
            {money(averageCost)}
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
          <p className="text-sm text-slate-400">Stock Value</p>
          <p className="mt-3 text-2xl font-bold text-cyan-400">
            {money(stock * averageCost)}
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-cyan-500/20 bg-[#101b30] p-5 md:p-7">
        <div className="mb-6 flex items-center gap-3">
          <div className="rounded-xl bg-cyan-500/10 p-3 text-cyan-400">
            <RefreshCw size={21} />
          </div>
          <div>
            <h2 className="text-xl font-bold">Stock Adjustment</h2>
            <p className="text-sm text-slate-400">
              Update the material stock quantity.
            </p>
          </div>
        </div>

        <form onSubmit={handleAdjustment} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-2 block text-sm text-slate-300">
                Action
              </label>
              <select
                value={adjustment.action}
                onChange={(e) =>
                  setAdjustment({
                    ...adjustment,
                    action: e.target.value,
                  })
                }
                className="w-full rounded-xl border border-white/10 bg-[#080f1e] px-4 py-3 outline-none focus:border-cyan-400"
              >
                <option value="IN">Stock In</option>
                <option value="OUT">Stock Out</option>
                <option value="DAMAGE">Damaged Stock</option>
                <option value="SET">Set Exact Stock</option>
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm text-slate-300">
                Quantity ({material.unit})
              </label>
              <input
                type="number"
                min="0"
                step="0.001"
                required
                value={adjustment.quantity}
                onChange={(e) =>
                  setAdjustment({
                    ...adjustment,
                    quantity: e.target.value,
                  })
                }
                placeholder="Enter quantity"
                className="w-full rounded-xl border border-white/10 bg-[#080f1e] px-4 py-3 outline-none focus:border-cyan-400"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm text-slate-300">
                Unit Cost (৳)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={adjustment.unitCost}
                onChange={(e) =>
                  setAdjustment({
                    ...adjustment,
                    unitCost: e.target.value,
                  })
                }
                placeholder="Optional"
                className="w-full rounded-xl border border-white/10 bg-[#080f1e] px-4 py-3 outline-none focus:border-cyan-400"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm text-slate-300">
                Notes
              </label>
              <input
                value={adjustment.notes}
                onChange={(e) =>
                  setAdjustment({
                    ...adjustment,
                    notes: e.target.value,
                  })
                }
                placeholder="Reason for adjustment"
                className="w-full rounded-xl border border-white/10 bg-[#080f1e] px-4 py-3 outline-none focus:border-cyan-400"
              />
            </div>
          </div>

          {adjustment.action === "SET" && (
            <p className="flex items-center gap-2 text-sm text-amber-400">
              <AlertTriangle size={16} />
              This will set the stock to the exact quantity entered.
            </p>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-cyan-500 px-6 py-3 font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
            >
              {saving ? "Updating..." : "Update Stock"}
            </button>
          </div>
        </form>
      </section>

      <section className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">
        <div className="flex items-center gap-3 border-b border-white/10 p-5">
          <History className="text-cyan-400" size={22} />
          <div>
            <h2 className="text-xl font-bold">Stock Movement History</h2>
            <p className="mt-1 text-sm text-slate-400">
              All stock changes for this material.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead className="bg-white/[0.04] text-slate-400">
              <tr>
                <th className="px-5 py-4">Date</th>
                <th className="px-5 py-4">Movement</th>
                <th className="px-5 py-4">Quantity</th>
                <th className="px-5 py-4">Unit Cost</th>
                <th className="px-5 py-4">Reference</th>
                <th className="px-5 py-4">Notes</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-white/5">
              {movements.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-10 text-center text-slate-400"
                  >
                    No stock movements found.
                  </td>
                </tr>
              ) : (
                movements.map((movement) => {
                  const incoming = [
                    "OPENING",
                    "PURCHASE",
                    "ADJUSTMENT_IN",
                  ].includes(movement.movementType);

                  return (
                    <tr key={movement.id} className="hover:bg-white/[0.03]">
                      <td className="px-5 py-4 text-slate-400">
                        {new Date(movement.createdAt).toLocaleString("en-BD")}
                      </td>

                      <td className="px-5 py-4">
                        <span className="inline-flex items-center gap-2">
                          {incoming ? (
                            <ArrowDownToLine
                              size={16}
                              className="text-emerald-400"
                            />
                          ) : (
                            <ArrowUpFromLine
                              size={16}
                              className="text-amber-400"
                            />
                          )}
                          {movement.movementType}
                        </span>
                      </td>

                      <td className="px-5 py-4 font-semibold">
                        {Number(movement.quantity).toLocaleString("en-BD")}{" "}
                        {movement.unit}
                      </td>

                      <td className="px-5 py-4">
                        {money(Number(movement.unitCost))}
                      </td>

                      <td className="px-5 py-4 text-slate-400">
                        {movement.referenceType || "—"}
                        {movement.referenceId
                          ? ` #${movement.referenceId}`
                          : ""}
                      </td>

                      <td className="max-w-xs truncate px-5 py-4 text-slate-400">
                        {movement.notes || "—"}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t border-white/10 p-5">
          <p className="text-sm text-slate-400">
            Page {page} of {totalPages}
          </p>

          <div className="flex gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((current) => current - 1)}
              className="rounded-lg border border-white/10 px-4 py-2 text-sm disabled:opacity-30"
            >
              Previous
            </button>

            <button
              disabled={page >= totalPages}
              onClick={() => setPage((current) => current + 1)}
              className="rounded-lg border border-white/10 px-4 py-2 text-sm disabled:opacity-30"
            >
              Next
            </button>
          </div>
        </div>
      </section>

      {material.notes && (
        <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <div className="flex items-center gap-2">
            <Package size={18} className="text-cyan-400" />
            <h2 className="font-bold">Material Notes</h2>
          </div>
          <p className="mt-3 text-sm text-slate-400">{material.notes}</p>
        </section>
      )}
    </main>
  );
}