
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Receipt,
  CircleDollarSign,
  Wallet,
  Clock,
  FileText,
  ArrowUpRight,
  RefreshCw,
} from "lucide-react";
import { toast } from "react-toastify";
import InvoiceTable, {
  type Invoice,
} from "@/components/invoices/invoice-table";

const money = (value: number) =>
  new Intl.NumberFormat("en-BD", {
    style: "currency",
    currency: "BDT",
    maximumFractionDigits: 2,
  }).format(value);

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const loadInvoices = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch("/api/invoices", {
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not load invoices.");
      }

      setInvoices(data.invoices || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInvoices();
  }, [loadInvoices]);

  const filteredInvoices = useMemo(() => {
    const value = search.toLowerCase().trim();

    return invoices.filter((invoice) => {
      const matchesSearch =
        !value ||
        [invoice.invoiceNo, invoice.customer, invoice.customerPhone]
          .join(" ")
          .toLowerCase()
          .includes(value);

      const matchesStatus =
        statusFilter === "ALL" || invoice.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [invoices, search, statusFilter]);

  const summary = useMemo(() => {
    const active = invoices.filter(
      (invoice) => invoice.status !== "VOID"
    );

    return {
      total: active.length,
      sales: active.reduce((sum, invoice) => sum + invoice.total, 0),
      collected: active.reduce((sum, invoice) => sum + invoice.paid, 0),
      due: active.reduce((sum, invoice) => sum + invoice.due, 0),
    };
  }, [invoices]);

  async function permanentlyDelete(invoice: Invoice) {
    try {
      setDeletingId(invoice.id);

      const response = await fetch(
        `/api/invoices?invoiceNo=${encodeURIComponent(invoice.invoiceNo)}`,
        { method: "DELETE" }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not delete invoice.");
      }

      setInvoices((previous) =>
        previous.filter((item) => item.id !== invoice.id)
      );

      toast.success(`Invoice ${invoice.invoiceNo} permanently deleted.`);

      if (data.restoredQuantity > 0) {
        toast.info(
          `${data.restoredQuantity} product units restored to inventory.`
        );
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not delete invoice."
      );
    } finally {
      setDeletingId(null);
    }
  }

  function handleDelete(invoice: Invoice) {
    if (deletingId !== null) return;

    toast(
      ({ closeToast }) => (
        <div className="space-y-3">
          <p className="font-semibold text-white">
            Delete invoice {invoice.invoiceNo}?
          </p>

          <p className="text-sm leading-relaxed text-gray-300">
            This permanently deletes the invoice and its sales history.
            Related product stock will be restored. This cannot be undone.
          </p>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={closeToast}
              className="rounded-lg border border-white/15 px-3 py-2 text-sm text-gray-300 transition hover:bg-white/10"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={() => {
                closeToast();
                permanentlyDelete(invoice);
              }}
              className="rounded-lg bg-red-500 px-3 py-2 text-sm font-semibold text-white transition hover:bg-red-400"
            >
              Delete permanently
            </button>
          </div>
        </div>
      ),
      {
        autoClose: false,
        closeOnClick: false,
        draggable: false,
      }
    );
  }

  const summaryCards = [
    {
      label: "Total Invoices",
      value: summary.total.toLocaleString("en-BD"),
      icon: Receipt,
      color: "text-cyan-400",
      iconBg: "bg-cyan-400/10",
      description: "Active sales records",
    },
    {
      label: "Total Sales",
      value: money(summary.sales),
      icon: CircleDollarSign,
      color: "text-blue-400",
      iconBg: "bg-blue-400/10",
      description: "Total invoice value",
    },
    {
      label: "Collected",
      value: money(summary.collected),
      icon: Wallet,
      color: "text-emerald-400",
      iconBg: "bg-emerald-400/10",
      description: "Payments received",
    },
    {
      label: "Outstanding Due",
      value: money(summary.due),
      icon: Clock,
      color: "text-orange-400",
      iconBg: "bg-orange-400/10",
      description: "Pending collection",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page heading */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-cyan-400">
            <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
            Sales management
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Invoices
          </h1>

          <p className="mt-1 text-sm text-gray-400">
            Manage, review and track your customer invoices.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 sm:flex">
            <FileText size={17} className="text-cyan-400" />
            <span className="text-sm text-gray-300">
              {invoices.length} records
            </span>
          </div>

          <button
            type="button"
            onClick={loadInvoices}
            disabled={loading}
            className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.05] px-4 py-3 text-sm font-medium text-gray-200 transition hover:border-cyan-400/30 hover:bg-cyan-400/5 disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={loading ? "animate-spin" : ""}
            />
            Refresh
          </button>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {summaryCards.map((card) => {
          const Icon = card.icon;

          return (
            <div
              key={card.label}
              className="group rounded-2xl border border-white/[0.08] bg-[#111827]/80 p-5 transition duration-200 hover:border-cyan-400/20 hover:bg-[#151f30]"
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-400">
                    {card.label}
                  </p>

                  <h3 className="mt-3 break-words text-xl font-bold tracking-tight text-white">
                    {card.value}
                  </h3>
                </div>

                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${card.iconBg}`}
                >
                  <Icon size={21} className={card.color} />
                </div>
              </div>

              <div className="mt-4 flex items-center gap-1.5 border-t border-white/[0.06] pt-3">
                <ArrowUpRight size={14} className={card.color} />
                <span className="text-xs text-gray-500">
                  {card.description}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Reusable invoice table */}
      <InvoiceTable
        invoices={invoices}
        filteredInvoices={filteredInvoices}
        search={search}
        statusFilter={statusFilter}
        loading={loading}
        error={error}
        deletingId={deletingId}
        onSearchChange={setSearch}
        onStatusChange={setStatusFilter}
        onClearFilters={() => {
          setSearch("");
          setStatusFilter("ALL");
        }}
        onDelete={handleDelete}
      />
    </div>
  );
}
