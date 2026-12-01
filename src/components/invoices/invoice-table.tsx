
"use client";

import Link from "next/link";
import {
  Search,
  Receipt,
  Eye,
  Trash2,
  RefreshCw,
  CalendarDays,
} from "lucide-react";

export type Invoice = {
  id: number;
  invoiceNo: string;
  customer: string;
  customerPhone: string | null;
  date: string;
  subtotal: number;
  discount: number;
  total: number;
  paid: number;
  due: number;
  status: string;
};

type InvoiceTableProps = {
  invoices: Invoice[];
  filteredInvoices: Invoice[];
  search: string;
  statusFilter: string;
  loading: boolean;
  error: string;
  deletingId: number | null;
  onSearchChange: (value: string) => void;
  onStatusChange: (value: string) => void;
  onClearFilters: () => void;
  onDelete: (invoice: Invoice) => void;
};

const money = (value: number) =>
  new Intl.NumberFormat("en-BD", {
    style: "currency",
    currency: "BDT",
    maximumFractionDigits: 2,
  }).format(value);

const formatDate = (value: string) => {
  if (!value) return "—";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
};

const statusStyles: Record<string, string> = {
  PAID: "border-emerald-400/20 bg-emerald-400/10 text-emerald-400",
  DUE: "border-orange-400/20 bg-orange-400/10 text-orange-400",
  VOID: "border-red-400/20 bg-red-400/10 text-red-400",
};

const filters = [
  { label: "All invoices", value: "ALL" },
  { label: "Paid", value: "PAID" },
  { label: "Due", value: "DUE" },
  { label: "Void", value: "VOID" },
];

export default function InvoiceTable({
  invoices,
  filteredInvoices,
  search,
  statusFilter,
  loading,
  error,
  deletingId,
  onSearchChange,
  onStatusChange,
  onClearFilters,
  onDelete,
}: InvoiceTableProps) {
  const hasFilters = search.trim() !== "" || statusFilter !== "ALL";

  return (
    <section className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111827]/80">
      <div className="flex flex-col justify-between gap-3 border-b border-white/[0.08] px-5 py-5 sm:flex-row sm:items-center sm:px-6">
        <div>
          <h2 className="text-base font-semibold text-white">
            Invoice records
          </h2>
          <p className="mt-1 text-xs text-gray-500">
            View invoice details and payment information.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs text-gray-400">
          <CalendarDays size={15} className="text-cyan-400" />
          <span>Latest invoices first</span>
        </div>
      </div>

      <div className="space-y-4 border-b border-white/[0.08] px-5 py-5 sm:px-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-md">
            <Search
              size={17}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500"
            />

            <input
              type="text"
              placeholder="Search invoice number, customer..."
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              className="h-11 w-full rounded-xl border border-white/10 bg-[#0b1120] pl-10 pr-4 text-sm text-white outline-none transition placeholder:text-gray-600 focus:border-cyan-400/50 focus:ring-2 focus:ring-cyan-400/10"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-xl border border-white/[0.07] bg-[#0b1120] p-1">
            {filters.map((filter) => (
              <button
                key={filter.value}
                type="button"
                onClick={() => onStatusChange(filter.value)}
                className={`rounded-lg px-3 py-2 text-xs font-medium transition sm:text-sm ${
                  statusFilter === filter.value
                    ? "bg-cyan-400/10 text-cyan-300 shadow-sm"
                    : "text-gray-400 hover:bg-white/5 hover:text-white"
                }`}
              >
                {filter.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && (
        <div className="mx-5 mt-4 rounded-xl border border-red-400/20 bg-red-400/10 px-4 py-3 text-sm text-red-300 sm:mx-6">
          {error}
        </div>
      )}

      <div className="overflow-x-auto">
        {loading ? (
          <div className="flex min-h-64 flex-col items-center justify-center gap-3 text-gray-400">
            <RefreshCw size={24} className="animate-spin text-cyan-400" />
            <p className="text-sm">Loading invoices...</p>
          </div>
        ) : filteredInvoices.length === 0 ? (
          <div className="flex min-h-72 flex-col items-center justify-center px-5 text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.03]">
              <Receipt size={25} className="text-gray-500" />
            </div>

            <h3 className="font-semibold text-white">
              {hasFilters ? "No matching invoices" : "No invoices yet"}
            </h3>

            <p className="mt-2 max-w-sm text-sm text-gray-500">
              {hasFilters
                ? "Try another search term or choose a different status."
                : "Invoices created through POS will appear here."}
            </p>

            {hasFilters && (
              <button
                type="button"
                onClick={onClearFilters}
                className="mt-4 text-sm font-medium text-cyan-400 hover:text-cyan-300"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <table className="w-full min-w-[950px] border-collapse text-left">
            <thead>
              <tr className="border-b border-white/[0.07] bg-white/[0.025]">
                {[
                  "INVOICE DETAILS",
                  "CUSTOMER",
                  "DATE",
                  "TOTAL",
                  "PAID",
                  "DUE",
                  "STATUS",
                  "ACTIONS",
                ].map((heading) => (
                  <th
                    key={heading}
                    className="whitespace-nowrap px-5 py-4 text-[10px] font-bold tracking-[0.12em] text-gray-500"
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y divide-white/[0.05]">
              {filteredInvoices.map((invoice) => (
                <tr
                  key={invoice.id}
                  className="transition hover:bg-white/[0.025]"
                >
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cyan-400/10 bg-cyan-400/[0.07]">
                        <Receipt size={18} className="text-cyan-400" />
                      </div>

                      <div>
                        <p className="whitespace-nowrap text-sm font-semibold text-cyan-300">
                          {invoice.invoiceNo}
                        </p>
                        <p className="mt-1 text-xs text-gray-600">
                          Record #{invoice.id}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="px-5 py-4">
                    <p className="whitespace-nowrap text-sm font-medium text-gray-200">
                      {invoice.customer}
                    </p>
                    <p className="mt-1 text-xs text-gray-500">
                      {invoice.customerPhone || "No phone number"}
                    </p>
                  </td>

                  <td className="whitespace-nowrap px-5 py-4 text-sm text-gray-400">
                    {formatDate(invoice.date)}
                  </td>

                  <td className="whitespace-nowrap px-5 py-4 text-sm font-semibold text-white">
                    {money(invoice.total)}
                  </td>

                  <td className="whitespace-nowrap px-5 py-4 text-sm font-medium text-emerald-400">
                    {money(invoice.paid)}
                  </td>

                  <td className="whitespace-nowrap px-5 py-4 text-sm font-medium text-orange-400">
                    {money(invoice.due)}
                  </td>

                  <td className="px-5 py-4">
                    <span
                      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                        statusStyles[invoice.status] ||
                        "border-white/10 bg-white/5 text-gray-400"
                      }`}
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-current" />
                      {invoice.status}
                    </span>
                  </td>

                  <td className="px-5 py-4">
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/invoices/print?invoiceNo=${encodeURIComponent(
                          invoice.invoiceNo
                        )}`}
                        title="View and print invoice"
                        className="flex h-9 w-9 items-center justify-center rounded-lg border border-cyan-400/15 bg-cyan-400/[0.06] text-cyan-400 transition hover:border-cyan-400/40 hover:bg-cyan-400/15"
                      >
                        <Eye size={16} />
                      </Link>

                      <button
                        type="button"
                        title="Permanently delete invoice"
                        onClick={() => onDelete(invoice)}
                        disabled={deletingId === invoice.id}
                        className="flex h-9 w-9 items-center justify-center rounded-lg border border-red-400/10 bg-red-400/[0.04] text-red-400 transition hover:border-red-400/30 hover:bg-red-400/10 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {deletingId === invoice.id ? (
                          <RefreshCw size={15} className="animate-spin" />
                        ) : (
                          <Trash2 size={16} />
                        )}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="flex flex-col justify-between gap-2 border-t border-white/[0.07] px-5 py-4 sm:flex-row sm:items-center sm:px-6">
        <p className="text-xs text-gray-500">
          Showing{" "}
          <span className="font-semibold text-gray-300">
            {filteredInvoices.length}
          </span>{" "}
          of{" "}
          <span className="font-semibold text-gray-300">
            {invoices.length}
          </span>{" "}
          invoices
        </p>

        <p className="text-xs text-gray-600">
          Marvellous Engineers · Invoice Management
        </p>
      </div>
    </section>
  );
}
