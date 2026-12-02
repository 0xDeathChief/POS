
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
        <div className="customer-delete-confirm">
          <p className="customer-delete-title">
            Delete {customer.name}?
          </p>

          <p className="customer-delete-description">
            Are you sure you want to delete this customer?
            This action cannot be undone.
          </p>

          <div className="customer-delete-actions">
            <button
              type="button"
              onClick={closeToast}
              className="customer-delete-cancel"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={() => {
                closeToast();
                deleteCustomer(customer);
              }}
              className="customer-delete-submit"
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
      color: "blue",
    },
    {
      label: "Phone Numbers",
      value: summary.phone.toLocaleString("en-BD"),
      description: "Available contacts",
      icon: Phone,
      color: "cyan",
    },
    {
      label: "Email Addresses",
      value: summary.email.toLocaleString("en-BD"),
      description: "Email information",
      icon: Mail,
      color: "violet",
    },
    {
      label: "Addresses",
      value: summary.address.toLocaleString("en-BD"),
      description: "Saved locations",
      icon: MapPin,
      color: "amber",
    },
  ] as const;

  return (
    <main className="customers-page">
      {/* Page heading */}
      <div className="customers-page-header">
        <div>
          <div className="section-kicker">
            <span className="section-kicker-dot" />
            Customer management
          </div>

          <h1 className="customers-title">Customers</h1>

          <p className="customers-description">
            Manage customer profiles and contact information.
          </p>
        </div>

        <div className="customers-header-actions">
          <div className="customers-record-count">
            <UserRound size={17} />
            <span>
              {customers.length.toLocaleString("en-BD")} records
            </span>
          </div>

          {/* REFRESH BUTTON */}
          <button
            type="button"
            onClick={loadCustomers}
            disabled={loading}
            className="btn-secondary customers-refresh"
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
      <div className="customers-metrics">
        {summaryCards.map((card) => {
          const Icon = card.icon;

          return (
            <article
              key={card.label}
              className={`metric-card metric-${card.color} customers-metric`}
            >
              <div className="metric-top">
                <span>{card.label}</span>
                <span className="metric-icon">
                  <Icon size={21} />
                </span>
              </div>

              <strong>{card.value}</strong>

              <div className="customers-metric-description">
                <ArrowUpRight size={14} />
                <small>{card.description}</small>
              </div>
            </article>
          );
        })}
      </div>

      {/* Customer records */}
      <section className="customers-panel glass-panel">
        <div className="customers-panel-header">
          <div>
            <h2>Customer records</h2>
            <p>View and manage your registered customers.</p>
          </div>

          <div className="customers-panel-actions">
            <button
              type="button"
              onClick={exportCustomers}
              disabled={customers.length === 0}
              className="btn-secondary"
            >
              <Download size={16} />
              Export CSV
            </button>

            <button
              type="button"
              onClick={openAddForm}
              className="btn-primary"
            >
              <Plus size={17} />
              Add Customer
            </button>
          </div>
        </div>

        {/* Search */}
        <div className="customers-toolbar">
          <div className="customers-search">
            <Search size={17} />

            <input
              type="text"
              placeholder="Search name, phone, email or address..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />

            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                title="Clear search"
              >
                <X size={15} />
              </button>
            )}
          </div>

          <span className="customers-result-count">
            {filteredCustomers.length.toLocaleString("en-BD")} results
          </span>
        </div>

        {/* Add / Edit form */}
        {showForm && (
          <div className="customers-form-section">
            <div className="customers-form-heading">
              <div>
                <span className="section-kicker">Customer details</span>
                <h3>
                  {editingId ? "Edit Customer" : "Add New Customer"}
                </h3>
              </div>

              <button
                type="button"
                onClick={closeForm}
                className="customers-close-button"
                aria-label="Close form"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="customers-form">
              <div className="customers-form-grid">
                <div className="customers-field">
                  <label>
                    Customer Name <span>*</span>
                  </label>
                  <input
                    required
                    maxLength={150}
                    value={form.name}
                    onChange={(e) =>
                      setForm({ ...form, name: e.target.value })
                    }
                    placeholder="Enter customer name"
                  />
                </div>

                <div className="customers-field">
                  <label>Phone Number</label>
                  <input
                    maxLength={30}
                    value={form.phone}
                    onChange={(e) =>
                      setForm({ ...form, phone: e.target.value })
                    }
                    placeholder="Enter phone number"
                  />
                </div>

                <div className="customers-field">
                  <label>Email Address</label>
                  <input
                    type="email"
                    maxLength={190}
                    value={form.email}
                    onChange={(e) =>
                      setForm({ ...form, email: e.target.value })
                    }
                    placeholder="Enter email address"
                  />
                </div>

                <div className="customers-field">
                  <label>Address</label>
                  <input
                    value={form.address}
                    onChange={(e) =>
                      setForm({ ...form, address: e.target.value })
                    }
                    placeholder="Enter customer address"
                  />
                </div>
              </div>

              {error && (
                <div className="customers-form-error">
                  {error}
                </div>
              )}

              <div className="customers-form-actions">
                <button
                  type="button"
                  onClick={closeForm}
                  className="btn-secondary"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="btn-primary"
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
          <div className="customers-page-error">
            {error}
          </div>
        )}

        {/* Customer table */}
        <div className="customers-table-wrapper">
          {loading ? (
            <div className="customers-empty">
              <RefreshCw size={25} className="animate-spin" />
              <p>Loading customers...</p>
            </div>
          ) : filteredCustomers.length === 0 ? (
            <div className="customers-empty">
              <div className="customers-empty-icon">
                <Users size={26} />
              </div>

              <h3>
                {search ? "No matching customers" : "No customers yet"}
              </h3>

              <p>
                {search
                  ? "Try another search term."
                  : "Add your first customer to get started."}
              </p>

              {search ? (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="customers-text-button"
                >
                  Clear search
                </button>
              ) : (
                <button
                  type="button"
                  onClick={openAddForm}
                  className="btn-primary"
                >
                  <Plus size={16} />
                  Add Customer
                </button>
              )}
            </div>
          ) : (
            <table className="data-table customers-table">
              <thead>
                <tr>
                  <th>CUSTOMER</th>
                  <th>PHONE NUMBER</th>
                  <th>EMAIL ADDRESS</th>
                  <th>ADDRESS</th>
                  <th>ACTIONS</th>
                </tr>
              </thead>

              <tbody>
                {filteredCustomers.map((customer) => (
                  <tr key={customer.id}>
                    <td>
                      <div className="customers-name-cell">
                        <div className="customers-avatar">
                          <UserRound size={18} />
                        </div>

                        <div>
                          <p className="customers-name">
                            {customer.name}
                          </p>
                          <span className="customers-id">
                            Customer #{customer.id}
                          </span>
                        </div>
                      </div>
                    </td>

                    <td>
                      <div className="customers-contact-cell">
                        <Phone size={14} />
                        <span>{customer.phone || "—"}</span>
                      </div>
                    </td>

                    <td>
                      <div className="customers-contact-cell">
                        <Mail size={14} />
                        <span>{customer.email || "—"}</span>
                      </div>
                    </td>

                    <td>
                      <div className="customers-contact-cell customers-address-cell">
                        <MapPin size={14} />
                        <span>{customer.address || "—"}</span>
                      </div>
                    </td>

                    <td>
                      <div className="customers-row-actions">
                        <button
                          type="button"
                          title="Edit customer"
                          aria-label={`Edit ${customer.name}`}
                          onClick={() => openEditForm(customer)}
                          className="customers-icon-button edit"
                        >
                          <Pencil size={16} />
                        </button>

                        <button
                          type="button"
                          title="Delete customer"
                          aria-label={`Delete ${customer.name}`}
                          onClick={() => handleDelete(customer)}
                          className="customers-icon-button delete"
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
        <div className="customers-panel-footer">
          <p>
            Showing <strong>{filteredCustomers.length}</strong> of{" "}
            <strong>{customers.length}</strong> customers
          </p>

          <span>Marvellous Engineers · Customer Management</span>
        </div>
      </section>
    </main>
  );
}
