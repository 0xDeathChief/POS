
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Search,
  Plus,
  Pencil,
  Trash2,
  X,
  Users,
  Phone,
  Mail,
  MapPin,
  Download,
  RefreshCw,
  UserRound,
  ArrowUpRight,
} from "lucide-react";
import { toast } from "react-toastify";

type Customer = {
  id: number;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  created_at: string;
};

type CustomerForm = {
  name: string;
  phone: string;
  email: string;
  address: string;
};

const emptyForm: CustomerForm = {
  name: "",
  phone: "",
  email: "",
  address: "",
};

export default function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState<CustomerForm>(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const loadCustomers = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch("/api/customers", {
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not load customers.");
      }

      setCustomers(data.customers || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  const filteredCustomers = useMemo(() => {
    const value = search.toLowerCase().trim();

    if (!value) return customers;

    return customers.filter((customer) =>
      [
        customer.name,
        customer.phone,
        customer.email,
        customer.address,
      ]
        .join(" ")
        .toLowerCase()
        .includes(value)
    );
  }, [customers, search]);

  const summary = useMemo(
    () => ({
      total: customers.length,
      phone: customers.filter((customer) => customer.phone).length,
      email: customers.filter((customer) => customer.email).length,
      address: customers.filter((customer) => customer.address).length,
    }),
    [customers]
  );

  function exportCustomers() {
    if (customers.length === 0) {
      toast.warning("No customers available to export.");
      return;
    }

    try {
      const headers = [
        "Customer ID",
        "Name",
        "Phone",
        "Email",
        "Address",
        "Registration Date",
      ];

      const escapeCSV = (value: string | number | null) => {
        const safeValue = String(value ?? "");

        const protectedValue = /^[\s]*[=+\-@]/.test(safeValue)
          ? `'${safeValue}`
          : safeValue;

        return `"${protectedValue.replace(/"/g, '""')}"`;
      };

      const rows = customers.map((customer) => [
        customer.id,
        customer.name,
        customer.phone,
        customer.email,
        customer.address,
        customer.created_at
          ? new Date(customer.created_at).toLocaleDateString("en-GB")
          : "",
      ]);

      const csv = [
        headers.map(escapeCSV).join(","),
        ...rows.map((row) => row.map(escapeCSV).join(",")),
      ].join("\r\n");

      const blob = new Blob(["\uFEFF" + csv], {
        type: "text/csv;charset=utf-8;",
      });

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download = `AirDesk_Customers_${new Date()
        .toISOString()
        .slice(0, 10)}.csv`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      URL.revokeObjectURL(url);

      toast.success("Customer list exported successfully!");
    } catch {
      toast.error("Could not export customers.");
    }
  }

  function openAddForm() {
    setEditingId(null);
    setForm(emptyForm);
    setError("");
    setShowForm(true);
  }

  function openEditForm(customer: Customer) {
    setEditingId(customer.id);

    setForm({
      name: customer.name,
      phone: customer.phone || "",
      email: customer.email || "",
      address: customer.address || "",
    });

    setError("");
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm);
    setError("");
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!form.name.trim()) {
      setError("Customer name is required.");
      toast.warning("Customer name is required.");
      return;
    }

    const wasEditing = editingId !== null;

    try {
      setSaving(true);
      setError("");

      const response = await fetch("/api/customers", {
        method: wasEditing ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...form,
          id: editingId,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not save customer.");
      }

      closeForm();
      await loadCustomers();

      toast.success(
        wasEditing
          ? "Customer updated successfully!"
          : "Customer added successfully!"
      );
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Something went wrong.";

      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  async function deleteCustomer(customer: Customer) {
    try {
      const response = await fetch(
        `/api/customers?id=${customer.id}`,
        { method: "DELETE" }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not delete customer.");
      }

      await loadCustomers();
      toast.success("Customer deleted successfully!");
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Could not delete customer."
      );
    }
  }

  function handleDelete(customer: Customer) {
    toast(
      ({ closeToast }) => (
        <div className="space-y-3">
          <p className="font-semibold text-white">
            Delete {customer.name}?
          </p>

          <p className="text-sm leading-relaxed text-gray-300">
            Are you sure you want to delete this customer?
            This action cannot be undone.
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
                deleteCustomer(customer);
              }}
              className="rounded-lg bg-red-500 px-3 py-2 text-sm font-semibold text-white transition hover:bg-red-400"
            >
              Delete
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
      label: "Total Customers",
      value: summary.total.toLocaleString("en-BD"),
      description: "Registered customers",
      icon: Users,
      color: "text-cyan-400",
      iconBg: "bg-cyan-400/10",
    },
    {
      label: "Phone Numbers",
      value: summary.phone.toLocaleString("en-BD"),
      description: "Available contacts",
      icon: Phone,
      color: "text-blue-400",
      iconBg: "bg-blue-400/10",
    },
    {
      label: "Email Addresses",
      value: summary.email.toLocaleString("en-BD"),
      description: "Email information",
      icon: Mail,
      color: "text-emerald-400",
      iconBg: "bg-emerald-400/10",
    },
    {
      label: "Addresses",
      value: summary.address.toLocaleString("en-BD"),
      description: "Saved locations",
      icon: MapPin,
      color: "text-orange-400",
      iconBg: "bg-orange-400/10",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page heading */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-cyan-400">
            <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
            Customer management
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Customers
          </h1>

          <p className="mt-1 text-sm text-gray-400">
            Manage customer profiles and contact information.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="hidden items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 sm:flex">
            <UserRound size={17} className="text-cyan-400" />
            <span className="text-sm text-gray-300">
              {customers.length} records
            </span>
          </div>

          <button
            type="button"
            onClick={loadCustomers}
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

                  <h3 className="mt-3 text-2xl font-bold tracking-tight text-white">
                    {card.value}
                  </h3>
                </div>

                <div
                  className={`flex h-11 w-11 items-center justify-center rounded-xl ${card.iconBg}`}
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

      {/* Customer management panel */}
      <section className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111827]/80">
        {/* Panel heading */}
        <div className="flex flex-col justify-between gap-3 border-b border-white/[0.08] px-5 py-5 sm:flex-row sm:items-center sm:px-6">
          <div>
            <h2 className="text-base font-semibold text-white">
              Customer records
            </h2>
            <p className="mt-1 text-xs text-gray-500">
              View and manage your registered customers.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={exportCustomers}
              disabled={customers.length === 0}
              className="flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm font-medium text-gray-300 transition hover:border-cyan-400/30 hover:bg-cyan-400/5 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Download size={16} />
              Export CSV
            </button>

            <button
              type="button"
              onClick={openAddForm}
              className="flex items-center justify-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-cyan-400"
            >
              <Plus size={17} />
              Add Customer
            </button>
          </div>
        </div>

        {/* Search */}
        <div className="border-b border-white/[0.08] px-5 py-5 sm:px-6">
          <div className="relative w-full lg:max-w-md">
            <Search
              size={17}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500"
            />

            <input
              type="text"
              placeholder="Search name, phone, email or address..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-11 w-full rounded-xl border border-white/10 bg-[#0b1120] pl-10 pr-4 text-sm text-white outline-none transition placeholder:text-gray-600 focus:border-cyan-400/50 focus:ring-2 focus:ring-cyan-400/10"
            />
          </div>
        </div>

        {/* Add / Edit form */}
        {showForm && (
          <div className="border-b border-cyan-400/10 bg-[#0b1120]/70 p-5 sm:p-6">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.15em] text-cyan-400">
                  Customer details
                </p>

                <h3 className="mt-1 text-lg font-semibold text-white">
                  {editingId ? "Edit Customer" : "Add New Customer"}
                </h3>
              </div>

              <button
                type="button"
                onClick={closeForm}
                className="rounded-lg border border-white/10 p-2 text-gray-400 transition hover:bg-white/10 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-medium text-gray-300">
                  Customer Name <span className="text-red-400">*</span>
                </label>

                <input
                  required
                  maxLength={150}
                  value={form.name}
                  onChange={(e) =>
                    setForm({ ...form, name: e.target.value })
                  }
                  placeholder="Enter customer name"
                  className="h-11 w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 text-sm text-white outline-none transition placeholder:text-gray-600 focus:border-cyan-400/50"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-gray-300">
                  Phone Number
                </label>

                <input
                  maxLength={30}
                  value={form.phone}
                  onChange={(e) =>
                    setForm({ ...form, phone: e.target.value })
                  }
                  placeholder="Enter phone number"
                  className="h-11 w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 text-sm text-white outline-none transition placeholder:text-gray-600 focus:border-cyan-400/50"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-gray-300">
                  Email Address
                </label>

                <input
                  type="email"
                  maxLength={190}
                  value={form.email}
                  onChange={(e) =>
                    setForm({ ...form, email: e.target.value })
                  }
                  placeholder="Enter email address"
                  className="h-11 w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 text-sm text-white outline-none transition placeholder:text-gray-600 focus:border-cyan-400/50"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-gray-300">
                  Address
                </label>

                <input
                  value={form.address}
                  onChange={(e) =>
                    setForm({ ...form, address: e.target.value })
                  }
                  placeholder="Enter customer address"
                  className="h-11 w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 text-sm text-white outline-none transition placeholder:text-gray-600 focus:border-cyan-400/50"
                />
              </div>

              {error && (
                <div className="rounded-xl border border-red-400/20 bg-red-400/10 px-4 py-3 text-sm text-red-300 sm:col-span-2">
                  {error}
                </div>
              )}

              <div className="flex justify-end gap-3 pt-2 sm:col-span-2">
                <button
                  type="button"
                  onClick={closeForm}
                  className="rounded-xl border border-white/10 px-5 py-3 text-sm font-medium text-gray-300 transition hover:bg-white/5"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center gap-2 rounded-xl bg-cyan-500 px-6 py-3 text-sm font-semibold text-white transition hover:bg-cyan-400 disabled:opacity-50"
                >
                  {saving && (
                    <RefreshCw size={15} className="animate-spin" />
                  )}

                  {saving
                    ? "Saving..."
                    : editingId
                      ? "Update Customer"
                      : "Save Customer"}
                </button>
              </div>
            </form>
          </div>
        )}

        {error && !showForm && (
          <div className="mx-5 mt-4 rounded-xl border border-red-400/20 bg-red-400/10 px-4 py-3 text-sm text-red-300 sm:mx-6">
            {error}
          </div>
        )}

        {/* Customer table */}
        <div className="overflow-x-auto">
          {loading ? (
            <div className="flex min-h-64 flex-col items-center justify-center gap-3 text-gray-400">
              <RefreshCw size={24} className="animate-spin text-cyan-400" />
              <p className="text-sm">Loading customers...</p>
            </div>
          ) : filteredCustomers.length === 0 ? (
            <div className="flex min-h-72 flex-col items-center justify-center px-5 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.03]">
                <Users size={25} className="text-gray-500" />
              </div>

              <h3 className="font-semibold text-white">
                {search ? "No matching customers" : "No customers yet"}
              </h3>

              <p className="mt-2 max-w-sm text-sm text-gray-500">
                {search
                  ? "Try another search term."
                  : "Add your first customer to get started."}
              </p>

              {search ? (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="mt-4 text-sm font-medium text-cyan-400 hover:text-cyan-300"
                >
                  Clear search
                </button>
              ) : (
                <button
                  type="button"
                  onClick={openAddForm}
                  className="mt-4 flex items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-cyan-400"
                >
                  <Plus size={16} />
                  Add Customer
                </button>
              )}
            </div>
          ) : (
            <table className="w-full min-w-[850px] border-collapse text-left">
              <thead>
                <tr className="border-b border-white/[0.07] bg-white/[0.025]">
                  {[
                    "CUSTOMER",
                    "PHONE NUMBER",
                    "EMAIL ADDRESS",
                    "ADDRESS",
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
                {filteredCustomers.map((customer) => (
                  <tr
                    key={customer.id}
                    className="transition hover:bg-white/[0.025]"
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cyan-400/10 bg-cyan-400/[0.07]">
                          <UserRound size={18} className="text-cyan-400" />
                        </div>

                        <div>
                          <p className="whitespace-nowrap text-sm font-semibold text-white">
                            {customer.name}
                          </p>
                          <p className="mt-1 text-xs text-gray-600">
                            Customer #{customer.id}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2 whitespace-nowrap text-sm text-gray-300">
                        <Phone size={14} className="text-gray-500" />
                        {customer.phone || "—"}
                      </div>
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2 whitespace-nowrap text-sm text-gray-300">
                        <Mail size={14} className="text-gray-500" />
                        {customer.email || "—"}
                      </div>
                    </td>

                    <td className="max-w-[240px] px-5 py-4">
                      <div className="flex items-center gap-2 text-sm text-gray-400">
                        <MapPin size={14} className="shrink-0 text-gray-500" />
                        <span className="truncate">
                          {customer.address || "—"}
                        </span>
                      </div>
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          title="Edit customer"
                          onClick={() => openEditForm(customer)}
                          className="flex h-9 w-9 items-center justify-center rounded-lg border border-cyan-400/15 bg-cyan-400/[0.06] text-cyan-400 transition hover:border-cyan-400/40 hover:bg-cyan-400/15"
                        >
                          <Pencil size={16} />
                        </button>

                        <button
                          type="button"
                          title="Delete customer"
                          onClick={() => handleDelete(customer)}
                          className="flex h-9 w-9 items-center justify-center rounded-lg border border-red-400/10 bg-red-400/[0.04] text-red-400 transition hover:border-red-400/30 hover:bg-red-400/10"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-col justify-between gap-2 border-t border-white/[0.07] px-5 py-4 sm:flex-row sm:items-center sm:px-6">
          <p className="text-xs text-gray-500">
            Showing{" "}
            <span className="font-semibold text-gray-300">
              {filteredCustomers.length}
            </span>{" "}
            of{" "}
            <span className="font-semibold text-gray-300">
              {customers.length}
            </span>{" "}
            customers
          </p>

          <p className="text-xs text-gray-600">
            AirDesk · Customer Management
          </p>
        </div>
      </section>
    </div>
  );
}
