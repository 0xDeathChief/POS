
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import toast from "react-hot-toast";

type Material = {
  id: number;
  materialName: string;
  materialCode: string | null;
  unit: string;
  currentStock: number;
  averageCost: number;
};

type PurchaseLine = {
  id: number;
  materialId: string;
  quantity: string;
  unitCost: string;
};

type Purchase = {
  id: number;
  purchaseNo: string;
  supplierName: string | null;
  supplierPhone?: string | null;
  purchaseDate: string;
  subtotal: number;
  discount: number;
  totalAmount: number;
  paidAmount: number;
  dueAmount: number;
  status: string;
  itemCount?: number;
};

type PurchaseDetail = Purchase & {
  notes?: string | null;
  items: {
    id: number;
    materialId: number;
    materialName: string;
    materialCode?: string | null;
    quantity: number;
    unit: string;
    unitCost: number;
    lineTotal: number;
  }[];
};

type ApiResponse = {
  message?: string;
  error?: string;
  purchase?: { purchaseNo?: string };
  purchases?: Purchase[];
  pagination?: {
    page?: number;
    limit?: number;
    total?: number;
    totalPages?: number;
  };
};

const inputClass =
  "w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-white outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/10";

const emptyLine = (id: number): PurchaseLine => ({
  id,
  materialId: "",
  quantity: "1",
  unitCost: "0",
});

function notify(type: "success" | "error" | "info", message: string) {
  const styles = {
    success: {
      border: "border-emerald-500/40",
      background: "bg-slate-900",
      icon: "✓",
      iconColor: "text-emerald-400",
      title: "Success",
    },
    error: {
      border: "border-red-500/40",
      background: "bg-slate-900",
      icon: "!",
      iconColor: "text-red-400",
      title: "Error",
    },
    info: {
      border: "border-cyan-500/40",
      background: "bg-slate-900",
      icon: "i",
      iconColor: "text-cyan-400",
      title: "Information",
    },
  };

  const style = styles[type];

  toast.custom(
    (t) => (
      <div
        className={`flex w-full max-w-sm items-start gap-3 rounded-xl border ${style.border} ${style.background} p-4 shadow-2xl shadow-black/40 transition-all ${
          t.visible ? "translate-y-0 opacity-100" : "-translate-y-2 opacity-0"
        }`}
      >
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-800 text-lg font-bold ${style.iconColor}`}
        >
          {style.icon}
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-white">{style.title}</p>
          <p className="mt-1 break-words text-sm text-slate-300">
            {message}
          </p>
        </div>

        <button
          type="button"
          onClick={() => toast.dismiss(t.id)}
          className="text-slate-500 transition hover:text-white"
        >
          ✕
        </button>
      </div>
    ),
    {
      duration: 4000,
      position: "top-right",
    },
  );
}

function getLocalDate() {
  const date = new Date();

  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function money(value: number) {
  return `৳${Number(value || 0).toLocaleString("en-BD", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function numberValue(value: unknown) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function normalizeMaterials(data: any): Material[] {
  const list = Array.isArray(data) ? data : data?.materials || [];

  return list.map((item: any) => ({
    id: Number(item.id),
    materialName: String(item.materialName ?? item.material_name ?? ""),
    materialCode: item.materialCode ?? item.material_code ?? null,
    unit: String(item.unit ?? item.materialUnit ?? item.material_unit ?? ""),
    currentStock: numberValue(item.currentStock ?? item.current_stock),
    averageCost: numberValue(item.averageCost ?? item.average_cost),
  }));
}

function formatDate(value: string) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString("en-GB");
}

// Escape CSV values so commas, quotes, and new lines do not break the file.
function csvValue(value: unknown) {
  const text = String(value ?? "");
  return `"${text.replace(/"/g, '""')}"`;
}

export default function MaterialPurchasesClient() {
  const nextLineId = useRef(2);

  const [materials, setMaterials] = useState<Material[]>([]);
  const [lines, setLines] = useState<PurchaseLine[]>([emptyLine(1)]);

  const [supplierName, setSupplierName] = useState("");
  const [supplierPhone, setSupplierPhone] = useState("");
  const [purchaseDate, setPurchaseDate] = useState(getLocalDate);
  const [discount, setDiscount] = useState("0");
  const [paidAmount, setPaidAmount] = useState("0");
  const [notes, setNotes] = useState("");

  const [loadingMaterials, setLoadingMaterials] = useState(true);
  const [saving, setSaving] = useState(false);

  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [selectedPurchase, setSelectedPurchase] =
    useState<PurchaseDetail | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const subtotal = useMemo(
    () =>
      lines.reduce(
        (sum, line) =>
          sum + numberValue(line.quantity) * numberValue(line.unitCost),
        0,
      ),
    [lines],
  );

  const discountValue = Math.max(0, numberValue(discount));
  const total = Math.max(0, subtotal - discountValue);
  const paid = Math.max(0, numberValue(paidAmount));
  const due = Math.max(0, total - paid);

  async function loadMaterials() {
    const response = await fetch("/api/materials", {
      cache: "no-store",
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.message || data.error || "Could not load materials.",
      );
    }

    setMaterials(normalizeMaterials(data));
  }

  async function loadHistory(currentPage = page, currentSearch = search) {
    setLoadingHistory(true);

    try {
      const params = new URLSearchParams({
        page: String(currentPage),
        limit: "10",
        search: currentSearch,
      });

      const response = await fetch(
        `/api/materials/purchases?${params.toString()}`,
        { cache: "no-store" },
      );

      const data = (await response.json()) as ApiResponse;

      if (!response.ok) {
        throw new Error(
          data.message || data.error || "Could not load purchase history.",
        );
      }

      setPurchases(data.purchases || []);
      setTotalPages(Math.max(1, data.pagination?.totalPages || 1));
    } catch (err) {
      notify(
        "error",
        err instanceof Error ? err.message : "Could not load purchase history.",
      );
    } finally {
      setLoadingHistory(false);
    }
  }

  // Export every page of the current search result as one CSV file.
  async function exportPurchaseHistory() {
    setExporting(true);

    const loadingToast = toast.loading("Preparing purchase history export...");

    try {
      const exportLimit = 10;
      const allPurchases: Purchase[] = [];

      // First request tells us how many pages exist.
      const firstParams = new URLSearchParams({
        page: "1",
        limit: String(exportLimit),
        search,
      });

      const firstResponse = await fetch(
        `/api/materials/purchases?${firstParams.toString()}`,
        { cache: "no-store" },
      );

      const firstData = (await firstResponse.json()) as ApiResponse;

      if (!firstResponse.ok) {
        throw new Error(
          firstData.message ||
            firstData.error ||
            "Could not export purchase history.",
        );
      }

      allPurchases.push(...(firstData.purchases || []));

      const pages = Math.max(1, firstData.pagination?.totalPages || 1);

      // Fetch the remaining pages using the same search filter.
      for (let currentPage = 2; currentPage <= pages; currentPage++) {
        const params = new URLSearchParams({
          page: String(currentPage),
          limit: String(exportLimit),
          search,
        });

        const response = await fetch(
          `/api/materials/purchases?${params.toString()}`,
          { cache: "no-store" },
        );

        const data = (await response.json()) as ApiResponse;

        if (!response.ok) {
          throw new Error(
            data.message ||
              data.error ||
              `Could not export purchase history page ${currentPage}.`,
          );
        }

        allPurchases.push(...(data.purchases || []));
      }

      if (allPurchases.length === 0) {
        toast.dismiss(loadingToast);
        notify("info", "There are no purchases to export.");
        return;
      }

      const headers = [
        "Purchase No",
        "Purchase Date",
        "Supplier Name",
        "Supplier Phone",
        "Subtotal",
        "Discount",
        "Total Amount",
        "Paid Amount",
        "Due Amount",
        "Status",
        "Item Count",
      ];

      const rows = allPurchases.map((purchase) => [
        purchase.purchaseNo,
        formatDate(purchase.purchaseDate),
        purchase.supplierName || "",
        purchase.supplierPhone || "",
        numberValue(purchase.subtotal).toFixed(2),
        numberValue(purchase.discount).toFixed(2),
        numberValue(purchase.totalAmount).toFixed(2),
        numberValue(purchase.paidAmount).toFixed(2),
        numberValue(
          purchase.dueAmount ??
            purchase.totalAmount - purchase.paidAmount,
        ).toFixed(2),
        purchase.status || "RECEIVED",
        purchase.itemCount ?? "",
      ]);

      const csvContent = [
        headers.map(csvValue).join(","),
        ...rows.map((row) => row.map(csvValue).join(",")),
      ].join("\r\n");

      // BOM helps Excel correctly recognize UTF-8 text.
      const blob = new Blob(["\uFEFF", csvContent], {
        type: "text/csv;charset=utf-8;",
      });

      const downloadUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = downloadUrl;
      link.download = `purchase-history-${getLocalDate()}.csv`;

      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      URL.revokeObjectURL(downloadUrl);

      toast.dismiss(loadingToast);

      notify(
        "success",
        `Exported ${allPurchases.length} purchase records successfully.`,
      );
    } catch (err) {
      toast.dismiss(loadingToast);

      notify(
        "error",
        err instanceof Error
          ? err.message
          : "Could not export purchase history.",
      );
    } finally {
      setExporting(false);
    }
  }

  useEffect(() => {
    let active = true;

    async function initialLoad() {
      try {
        await loadMaterials();
      } catch (err) {
        if (active) {
          notify(
            "error",
            err instanceof Error ? err.message : "Could not load materials.",
          );
        }
      } finally {
        if (active) setLoadingMaterials(false);
      }
    }

    initialLoad();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadHistory(page, search);
    }, 250);

    return () => clearTimeout(timer);
  }, [page, search]);

  function getSelectedMaterial(materialId: string) {
    return materials.find((item) => item.id === Number(materialId));
  }

  function addLine() {
    const id = nextLineId.current++;
    setLines((current) => [...current, emptyLine(id)]);
  }

  function removeLine(id: number) {
    setLines((current) =>
      current.length <= 1 ? current : current.filter((line) => line.id !== id),
    );
  }

  function updateLine(
    id: number,
    field: "quantity" | "unitCost",
    value: string,
  ) {
    setLines((current) =>
      current.map((line) =>
        line.id === id ? { ...line, [field]: value } : line,
      ),
    );
  }

  function selectMaterial(id: number, materialId: string) {
    const material = getSelectedMaterial(materialId);

    setLines((current) =>
      current.map((line) =>
        line.id === id
          ? {
              ...line,
              materialId,
              unitCost: material ? String(material.averageCost) : "0",
            }
          : line,
      ),
    );
  }

  function resetForm() {
    setSupplierName("");
    setSupplierPhone("");
    setPurchaseDate(getLocalDate());
    setDiscount("0");
    setPaidAmount("0");
    setNotes("");

    const id = nextLineId.current++;
    setLines([emptyLine(id)]);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (loadingMaterials) {
      notify("info", "Please wait until materials finish loading.");
      return;
    }

    if (!purchaseDate) {
      notify("error", "Please select a purchase date.");
      return;
    }

    if (lines.some((line) => !line.materialId)) {
      notify("error", "Please select a material for every row.");
      return;
    }

    if (
      lines.some(
        (line) =>
          !Number.isFinite(Number(line.quantity)) ||
          !Number.isFinite(Number(line.unitCost)) ||
          numberValue(line.quantity) <= 0 ||
          numberValue(line.unitCost) < 0,
      )
    ) {
      notify("error", "Please enter valid quantities and unit costs.");
      return;
    }

    const selectedIds = lines.map((line) => line.materialId);

    if (new Set(selectedIds).size !== selectedIds.length) {
      notify("error", "The same material cannot be selected more than once.");
      return;
    }

    if (discountValue > subtotal) {
      notify("error", "Discount cannot be greater than subtotal.");
      return;
    }

    if (paid > total) {
      notify("error", "Paid amount cannot be greater than total.");
      return;
    }

    setSaving(true);

    const loadingToast = toast.loading("Saving purchase...");

    try {
      const response = await fetch("/api/materials/purchases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supplierName,
          supplierPhone,
          purchaseDate,
          discount: discountValue,
          paidAmount: paid,
          notes,
          items: lines.map((line) => ({
            materialId: Number(line.materialId),
            quantity: Number(line.quantity),
            unitCost: Number(line.unitCost),
          })),
        }),
      });

      const data = (await response.json()) as ApiResponse;

      if (!response.ok) {
        throw new Error(
          data.message || data.error || "Purchase could not be saved.",
        );
      }

      toast.dismiss(loadingToast);

      notify(
        "success",
        data.purchase?.purchaseNo
          ? `Purchase ${data.purchase.purchaseNo} saved successfully.`
          : data.message || "Purchase saved successfully.",
      );

      resetForm();
      setPage(1);

      await Promise.all([loadMaterials(), loadHistory(1, search)]);
    } catch (err) {
      toast.dismiss(loadingToast);

      notify(
        "error",
        err instanceof Error ? err.message : "Purchase could not be saved.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function viewPurchase(id: number) {
    setSelectedPurchase(null);
    setLoadingDetails(true);

    try {
      const response = await fetch(`/api/materials/purchases/${id}`, {
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || data.error || "Could not load purchase details.",
        );
      }

      setSelectedPurchase(data.purchase);
    } catch (err) {
      notify(
        "error",
        err instanceof Error ? err.message : "Could not load purchase details.",
      );
    } finally {
      setLoadingDetails(false);
    }
  }

  async function performDeletePurchase(purchase: Purchase) {
    setDeletingId(purchase.id);

    const loadingToast = toast.loading("Deleting purchase...");

    try {
      const response = await fetch(`/api/materials/purchases/${purchase.id}`, {
        method: "DELETE",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || data.error || "Could not delete purchase.",
        );
      }

      toast.dismiss(loadingToast);

      notify(
        "success",
        data.message ||
          `Purchase ${purchase.purchaseNo} deleted successfully. Stock has been reversed.`,
      );

      if (selectedPurchase?.id === purchase.id) {
        setSelectedPurchase(null);
      }

      await Promise.all([loadMaterials(), loadHistory(page, search)]);
    } catch (err) {
      toast.dismiss(loadingToast);

      notify(
        "error",
        err instanceof Error ? err.message : "Could not delete purchase.",
      );
    } finally {
      setDeletingId(null);
    }
  }

  function confirmDeletePurchase(purchase: Purchase) {
    toast.custom(
      (t) => (
        <div
          className={`w-full max-w-md rounded-2xl border border-red-500/30 bg-slate-900 p-5 shadow-2xl shadow-black/50 transition-all ${
            t.visible ? "scale-100 opacity-100" : "scale-95 opacity-0"
          }`}
        >
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-500/10 text-xl font-bold text-red-400">
              !
            </div>

            <div className="min-w-0 flex-1">
              <h3 className="text-base font-bold text-white">
                Delete Purchase?
              </h3>

              <p className="mt-2 text-sm leading-6 text-slate-300">
                Are you sure you want to delete{" "}
                <span className="font-semibold text-cyan-300">
                  {purchase.purchaseNo}
                </span>
                ?
              </p>

              <p className="mt-2 text-xs leading-5 text-amber-300">
                The purchased quantities will also be reversed from material
                stock. This action cannot be undone.
              </p>

              <div className="mt-5 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => toast.dismiss(t.id)}
                  className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 transition hover:bg-slate-800"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  disabled={deletingId === purchase.id}
                  onClick={() => {
                    toast.dismiss(t.id);
                    void performDeletePurchase(purchase);
                  }}
                  className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Yes, Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      ),
      {
        duration: Infinity,
        position: "top-center",
      },
    );
  }

  return (
    <div className="min-h-screen space-y-6 bg-slate-950 p-4 text-white md:p-8">
      <header>
        <Link
          href="/materials"
          className="text-sm text-cyan-400 hover:text-cyan-300"
        >
          ← Back to Materials
        </Link>

        <h1 className="mt-3 text-3xl font-bold tracking-tight md:text-4xl">
          Material Purchases
        </h1>

        <p className="mt-2 text-sm text-slate-400">
          Record supplier purchases, update stock, and review purchase history.
        </p>
      </header>

      <form onSubmit={handleSubmit} className="space-y-6">
        <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-xl">
          <h2 className="mb-5 text-xl font-semibold">Supplier Information</h2>

          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <label className="mb-2 block text-sm text-slate-400">
                Supplier Name
              </label>
              <input
                value={supplierName}
                onChange={(e) => setSupplierName(e.target.value)}
                maxLength={150}
                placeholder="Supplier name"
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-2 block text-sm text-slate-400">
                Supplier Phone
              </label>
              <input
                value={supplierPhone}
                onChange={(e) => setSupplierPhone(e.target.value)}
                maxLength={30}
                placeholder="Phone number"
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-2 block text-sm text-slate-400">
                Purchase Date
              </label>
              <input
                type="date"
                required
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-xl">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold">Purchase Items</h2>
              <p className="mt-1 text-xs text-slate-500">
                Select materials, check their units, and enter purchase costs.
              </p>
            </div>

            <button
              type="button"
              onClick={addLine}
              className="rounded-lg bg-cyan-600 px-4 py-2.5 text-sm font-semibold hover:bg-cyan-500"
            >
              + Add Material
            </button>
          </div>

          {loadingMaterials && (
            <p className="rounded-lg bg-slate-950 p-4 text-sm text-slate-400">
              Loading materials...
            </p>
          )}

          {!loadingMaterials && materials.length === 0 && (
            <p className="rounded-lg border border-amber-500/20 bg-amber-500/10 p-4 text-sm text-amber-300">
              No materials found. Create a material before making a purchase.
            </p>
          )}

          <div className="space-y-4">
            {lines.map((line, index) => {
              const material = getSelectedMaterial(line.materialId);

              const lineTotal =
                numberValue(line.quantity) * numberValue(line.unitCost);

              return (
                <div
                  key={line.id}
                  className="rounded-xl border border-slate-800 bg-slate-950/70 p-4"
                >
                  <div className="mb-4 flex items-center justify-between">
                    <span className="text-sm font-semibold text-cyan-400">
                      Item #{index + 1}
                    </span>

                    <button
                      type="button"
                      onClick={() => removeLine(line.id)}
                      disabled={lines.length === 1}
                      className="rounded-lg border border-red-500/30 px-3 py-1.5 text-xs text-red-400 hover:bg-red-500/10 disabled:opacity-30"
                    >
                      Remove
                    </button>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
                    <div className="xl:col-span-2">
                      <label className="mb-2 block text-xs text-slate-400">
                        Material
                      </label>

                      <select
                        required
                        value={line.materialId}
                        disabled={loadingMaterials}
                        onChange={(e) =>
                          selectMaterial(line.id, e.target.value)
                        }
                        className={inputClass}
                      >
                        <option value="">Select material</option>

                        {materials.map((item) => {
                          const alreadySelected = lines.some(
                            (other) =>
                              other.id !== line.id &&
                              other.materialId === String(item.id),
                          );

                          return (
                            <option
                              key={item.id}
                              value={item.id}
                              disabled={alreadySelected}
                            >
                              {item.materialName}
                              {item.materialCode
                                ? ` (${item.materialCode})`
                                : ""}
                              {alreadySelected ? " - Selected" : ""}
                            </option>
                          );
                        })}
                      </select>
                    </div>

                    <div>
                      <label className="mb-2 block text-xs text-slate-400">
                        Quantity
                      </label>

                      <input
                        required
                        type="number"
                        min="0.001"
                        step="0.001"
                        value={line.quantity}
                        onChange={(e) =>
                          updateLine(line.id, "quantity", e.target.value)
                        }
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-xs text-slate-400">
                        Unit
                      </label>

                      <div className="flex min-h-[42px] items-center rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-2.5 font-semibold text-cyan-300">
                        {material?.unit || "—"}
                      </div>
                    </div>

                    <div>
                      <label className="mb-2 block text-xs text-slate-400">
                        Unit Cost (৳)
                      </label>

                      <input
                        required
                        type="number"
                        min="0"
                        step="0.01"
                        value={line.unitCost}
                        onChange={(e) =>
                          updateLine(line.id, "unitCost", e.target.value)
                        }
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-xs text-slate-400">
                        Line Total
                      </label>

                      <div className="flex min-h-[42px] items-center rounded-lg border border-slate-800 bg-slate-900 px-3 py-2.5 font-semibold">
                        {money(lineTotal)}
                      </div>
                    </div>
                  </div>

                  {material && (
                    <p className="mt-3 text-xs text-slate-500">
                      Current Stock: {material.currentStock} {material.unit}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={addLine}
            className="mt-4 w-full rounded-lg border border-dashed border-slate-700 py-3 text-sm text-slate-400 hover:border-cyan-500 hover:text-cyan-400"
          >
            + Add Another Material
          </button>
        </section>

        <section className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-xl">
            <h2 className="mb-4 text-xl font-semibold">Additional Details</h2>

            <label className="mb-2 block text-sm text-slate-400">
              Purchase Notes
            </label>

            <textarea
              rows={6}
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Write purchase notes..."
              className={inputClass}
            />

            <p className="mt-2 text-right text-xs text-slate-500">
              {notes.length}/500
            </p>
          </div>

          <div className="space-y-5 rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-xl">
            <h2 className="text-xl font-semibold">Purchase Summary</h2>

            <div className="flex justify-between text-sm">
              <span className="text-slate-400">Subtotal</span>
              <span>{money(subtotal)}</span>
            </div>

            <div>
              <label className="mb-2 block text-sm text-slate-400">
                Discount (৳)
              </label>

              <input
                type="number"
                min="0"
                step="0.01"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                className={inputClass}
              />
            </div>

            <div className="flex justify-between border-t border-slate-800 pt-4 text-lg font-bold">
              <span>Total Amount</span>
              <span className="text-cyan-400">{money(total)}</span>
            </div>

            <div>
              <label className="mb-2 block text-sm text-slate-400">
                Paid Amount (৳)
              </label>

              <input
                type="number"
                min="0"
                step="0.01"
                value={paidAmount}
                onChange={(e) => setPaidAmount(e.target.value)}
                className={inputClass}
              />
            </div>

            <div className="flex justify-between border-t border-slate-800 pt-4">
              <span className="font-semibold">Due Amount</span>

              <span
                className={`text-lg font-bold ${
                  due > 0 ? "text-amber-400" : "text-emerald-400"
                }`}
              >
                {money(due)}
              </span>
            </div>

            <button
              type="submit"
              disabled={saving || loadingMaterials || materials.length === 0}
              className="w-full rounded-xl bg-cyan-600 px-5 py-3.5 font-semibold text-white shadow-lg shadow-cyan-950/30 hover:bg-cyan-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? "Saving Purchase..." : "Save Purchase"}
            </button>
          </div>
        </section>
      </form>

      {/* Purchase History */}
      <section className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold">Purchase History</h2>

            <p className="mt-1 text-sm text-slate-400">
              Review, inspect, export, and delete recorded purchases.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={exportPurchaseHistory}
              disabled={exporting || loadingHistory}
              className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {exporting ? (
                <>
                  <span className="animate-spin">↻</span>
                  Exporting...
                </>
              ) : (
                <>
                  <span>↓</span>
                  Export CSV
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => loadHistory(page, search)}
              disabled={loadingHistory}
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-cyan-300 hover:border-cyan-500 disabled:opacity-50"
            >
              Refresh
            </button>
          </div>
        </div>

        <p className="text-xs text-slate-500">
          Export includes all purchase records matching your search, across
          every history page.
        </p>

        <input
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Search purchase number, supplier name or phone..."
          className={inputClass}
        />

        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="border-b border-slate-700 text-xs uppercase text-slate-400">
              <tr>
                <th className="px-3 py-3">Purchase No.</th>
                <th className="px-3 py-3">Date</th>
                <th className="px-3 py-3">Supplier</th>
                <th className="px-3 py-3 text-right">Total</th>
                <th className="px-3 py-3 text-right">Paid</th>
                <th className="px-3 py-3 text-right">Due</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3 text-center">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-800">
              {loadingHistory ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-3 py-8 text-center text-slate-400"
                  >
                    Loading purchase history...
                  </td>
                </tr>
              ) : purchases.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-3 py-8 text-center text-slate-400"
                  >
                    No purchases found.
                  </td>
                </tr>
              ) : (
                purchases.map((purchase) => (
                  <tr key={purchase.id} className="hover:bg-slate-800/40">
                    <td className="px-3 py-4 font-semibold text-cyan-300">
                      {purchase.purchaseNo}
                    </td>

                    <td className="px-3 py-4 text-slate-300">
                      {formatDate(purchase.purchaseDate)}
                    </td>

                    <td className="px-3 py-4 text-slate-300">
                      {purchase.supplierName || "—"}
                    </td>

                    <td className="px-3 py-4 text-right">
                      {money(numberValue(purchase.totalAmount))}
                    </td>

                    <td className="px-3 py-4 text-right text-emerald-300">
                      {money(numberValue(purchase.paidAmount))}
                    </td>

                    <td className="px-3 py-4 text-right text-amber-300">
                      {money(
                        numberValue(
                          purchase.dueAmount ??
                            purchase.totalAmount - purchase.paidAmount,
                        ),
                      )}
                    </td>

                    <td className="px-3 py-4">
                      <span className="rounded-full border border-cyan-500/20 bg-cyan-500/10 px-2.5 py-1 text-xs text-cyan-300">
                        {purchase.status || "RECEIVED"}
                      </span>
                    </td>

                    <td className="px-3 py-4">
                      <div className="flex justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => viewPurchase(purchase.id)}
                          className="rounded-lg border border-cyan-500/30 px-3 py-1.5 text-xs text-cyan-300 hover:bg-cyan-500/10"
                        >
                          View
                        </button>

                        <button
                          type="button"
                          disabled={deletingId === purchase.id}
                          onClick={() => confirmDeletePurchase(purchase)}
                          className="rounded-lg border border-red-500/30 px-3 py-1.5 text-xs text-red-300 hover:bg-red-500/10 disabled:opacity-50"
                        >
                          {deletingId === purchase.id
                            ? "Deleting..."
                            : "Delete"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-slate-800 pt-4 text-sm">
          <span className="text-slate-400">
            Page {page} of {totalPages}
          </span>

          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1 || loadingHistory}
              onClick={() => setPage((value) => value - 1)}
              className="rounded-lg border border-slate-700 px-3 py-2 disabled:opacity-40"
            >
              Previous
            </button>

            <button
              type="button"
              disabled={page >= totalPages || loadingHistory}
              onClick={() => setPage((value) => value + 1)}
              className="rounded-lg border border-slate-700 px-3 py-2 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </section>

      {/* Purchase Details Modal */}
      {(loadingDetails || selectedPurchase) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setSelectedPurchase(null);
            }
          }}
        >
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-5 shadow-2xl">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-xl font-bold">Purchase Details</h2>

              <button
                type="button"
                onClick={() => setSelectedPurchase(null)}
                className="rounded-lg border border-slate-700 px-3 py-1.5 text-slate-300"
              >
                Close
              </button>
            </div>

            {loadingDetails ? (
              <p className="py-8 text-center text-slate-400">
                Loading details...
              </p>
            ) : (
              selectedPurchase && (
                <>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <p>
                      <span className="text-slate-400">Purchase No:</span>{" "}
                      {selectedPurchase.purchaseNo}
                    </p>

                    <p>
                      <span className="text-slate-400">Date:</span>{" "}
                      {formatDate(selectedPurchase.purchaseDate)}
                    </p>

                    <p>
                      <span className="text-slate-400">Supplier:</span>{" "}
                      {selectedPurchase.supplierName || "—"}
                    </p>

                    <p>
                      <span className="text-slate-400">Phone:</span>{" "}
                      {selectedPurchase.supplierPhone || "—"}
                    </p>
                  </div>

                  <div className="mt-5 overflow-x-auto">
                    <table className="w-full min-w-[550px] text-sm">
                      <thead className="border-b border-slate-700 text-left text-slate-400">
                        <tr>
                          <th className="py-3">Material</th>
                          <th className="py-3">Qty</th>
                          <th className="py-3">Unit</th>
                          <th className="py-3 text-right">Unit Cost</th>
                          <th className="py-3 text-right">Total</th>
                        </tr>
                      </thead>

                      <tbody className="divide-y divide-slate-800">
                        {selectedPurchase.items?.map((item) => (
                          <tr key={item.id}>
                            <td className="py-3">{item.materialName}</td>

                            <td className="py-3">{item.quantity}</td>
                            <td className="py-3">{item.unit}</td>

                            <td className="py-3 text-right">
                              {money(item.unitCost)}
                            </td>

                            <td className="py-3 text-right">
                              {money(item.lineTotal)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="ml-auto mt-5 max-w-sm space-y-2 border-t border-slate-700 pt-4 text-sm">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Subtotal</span>
                      <span>{money(selectedPurchase.subtotal)}</span>
                    </div>

                    <div className="flex justify-between">
                      <span className="text-slate-400">Discount</span>
                      <span>{money(selectedPurchase.discount)}</span>
                    </div>

                    <div className="flex justify-between font-bold">
                      <span>Total</span>
                      <span className="text-cyan-300">
                        {money(selectedPurchase.totalAmount)}
                      </span>
                    </div>

                    <div className="flex justify-between">
                      <span className="text-slate-400">Paid</span>
                      <span>{money(selectedPurchase.paidAmount)}</span>
                    </div>

                    <div className="flex justify-between">
                      <span className="text-slate-400">Due</span>
                      <span className="text-amber-300">
                        {money(selectedPurchase.dueAmount)}
                      </span>
                    </div>
                  </div>

                  {selectedPurchase.notes && (
                    <p className="mt-4 text-sm text-slate-400">
                      Notes: {selectedPurchase.notes}
                    </p>
                  )}
                </>
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
}
