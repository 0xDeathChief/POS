"use client";

import { useState } from "react";
import { X, UserPlus, Loader2 } from "lucide-react";

type AddEmployeeModalProps = {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
};

const initialForm = {
  fullName: "",
  phone: "",
  email: "",
  department: "",
  designation: "",
  joiningDate: "",
  address: "",
  status: "ACTIVE",
  notes: "",
  monthlySalary: "0",
  dailySalary: "0",
  overtimeHourlyRate: "0",
};

function getDaysInCurrentMonth() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
}

export default function AddEmployeeModal({
  open,
  onClose,
  onSuccess,
}: AddEmployeeModalProps) {
  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (!open) return null;

  const monthlySalary = Number(form.monthlySalary || 0);

  const dailySalary = monthlySalary / getDaysInCurrentMonth();

  const overtimeHourlyRate = dailySalary / 8;

  const updateField = (field: keyof typeof initialForm, value: string) => {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError("");

    try {
      if (!Number.isFinite(monthlySalary) || monthlySalary < 0) {
        throw new Error("Please enter a valid monthly salary.");
      }

      const response = await fetch("/api/employees", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...form,
          monthlySalary,
          dailySalary,
          overtimeHourlyRate,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to add employee.");
      }

      setForm(initialForm);
      onSuccess();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    "w-full rounded-xl border border-slate-700 bg-[#0b1120] px-3 py-2.5 text-sm text-white outline-none placeholder:text-slate-500 focus:border-blue-500";

  const readOnlyClass =
    "w-full cursor-not-allowed rounded-xl border border-slate-700 bg-slate-800/70 px-3 py-2.5 text-sm text-emerald-400 outline-none";

  const labelClass = "mb-1.5 block text-sm font-medium text-slate-300";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-700 bg-[#121b2d] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-700 p-5">
          <div className="flex items-center gap-3">
            <div className="grid size-10 place-items-center rounded-xl bg-blue-500/10 text-blue-400">
              <UserPlus size={20} />
            </div>

            <div>
              <h2 className="font-bold text-white">Add New Employee</h2>
              <p className="mt-1 text-xs text-slate-400">
                Enter employee information.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white"
            aria-label="Close modal"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            {/* Full Name */}
            <div>
              <label className={labelClass}>Full Name *</label>
              <input
                required
                value={form.fullName}
                onChange={(e) => updateField("fullName", e.target.value)}
                placeholder="Employee full name"
                className={inputClass}
              />
            </div>

            {/* Phone */}
            <div>
              <label className={labelClass}>Phone *</label>
              <input
                required
                value={form.phone}
                onChange={(e) => updateField("phone", e.target.value)}
                placeholder="01XXXXXXXXX"
                className={inputClass}
              />
            </div>

            {/* Email */}
            <div>
              <label className={labelClass}>Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => updateField("email", e.target.value)}
                placeholder="employee@example.com"
                className={inputClass}
              />
            </div>

            {/* Department */}
            <div>
              <label className={labelClass}>Department *</label>
              <select
                required
                value={form.department}
                onChange={(e) => updateField("department", e.target.value)}
                className={inputClass}
              >
                <option value="">Select department</option>
                <option value="Management">Management</option>
                <option value="Sales">Sales</option>
                <option value="Installation">Installation</option>
                <option value="Service">Service</option>
                <option value="Accounts">Accounts</option>
                <option value="Inventory">Inventory</option>
                <option value="Administration">Administration</option>
                <option value="worker">Worker</option>
              </select>
            </div>

            {/* Designation */}
            <div>
              <label className={labelClass}>Designation *</label>
              <input
                required
                value={form.designation}
                onChange={(e) => updateField("designation", e.target.value)}
                placeholder="e.g. HVAC Technician"
                className={inputClass}
              />
            </div>

            {/* Joining Date */}
            <div>
              <label className={labelClass}>Joining Date</label>
              <input
                type="date"
                value={form.joiningDate}
                onChange={(e) => updateField("joiningDate", e.target.value)}
                className={inputClass}
              />
            </div>

            {/* Monthly Salary */}
            <div>
              <label className={labelClass}>Monthly Salary (৳) *</label>
              <input
                type="number"
                min="0"
                step="0.01"
                required
                value={form.monthlySalary}
                onChange={(e) => updateField("monthlySalary", e.target.value)}
                placeholder="0.00"
                className={inputClass}
              />
              <p className="mt-1 text-xs text-slate-500">
                Enter the employee's monthly salary.
              </p>
            </div>

            {/* Daily Salary - Automatic */}
            <div>
              <label className={labelClass}>Daily Salary (৳)</label>
              <input
                type="text"
                value={dailySalary.toFixed(2)}
                readOnly
                className={readOnlyClass}
              />
              <p className="mt-1 text-xs text-slate-500">
                Monthly salary ÷ {getDaysInCurrentMonth()} days.
              </p>
            </div>

            {/* Overtime Rate - Automatic */}
            <div>
              <label className={labelClass}>Overtime Hourly Rate (৳)</label>
              <input
                type="text"
                value={overtimeHourlyRate.toFixed(2)}
                readOnly
                className={readOnlyClass}
              />
              <p className="mt-1 text-xs text-slate-500">
                Daily salary ÷ 8 hours.
              </p>
            </div>

            {/* Status */}
            <div>
              <label className={labelClass}>Status</label>
              <select
                value={form.status}
                onChange={(e) => updateField("status", e.target.value)}
                className={inputClass}
              >
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </select>
            </div>

            {/* Address */}
            <div className="sm:col-span-2">
              <label className={labelClass}>Address</label>
              <input
                value={form.address}
                onChange={(e) => updateField("address", e.target.value)}
                placeholder="Employee address"
                className={inputClass}
              />
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className={labelClass}>Notes</label>
            <textarea
              rows={3}
              value={form.notes}
              onChange={(e) => updateField("notes", e.target.value)}
              placeholder="Additional information..."
              className={inputClass}
            />
          </div>

          {/* Error */}
          {error && (
            <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400">
              {error}
            </div>
          )}

          {/* Actions */}
          <div className="flex justify-end gap-3 border-t border-slate-700 pt-5">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-300 transition hover:bg-slate-800"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <UserPlus size={16} />
                  Save Employee
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
