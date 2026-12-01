"use client";

import { useEffect, useState, type FormEvent } from "react";
import { X, Loader2 } from "lucide-react";

type Employee = {
  id: number;
  employee_code: string;
  full_name: string;
  phone: string;
  email: string | null;
  department: string;
  designation: string;
  joining_date: string | null;
  address: string | null;
  status: "ACTIVE" | "INACTIVE";
  notes: string | null;
  monthly_salary: number | string;
  daily_salary: number | string;
  overtime_hourly_rate: number | string;
};

type Props = {
  open: boolean;
  employee: Employee | null;
  onClose: () => void;
  onSuccess: () => void;
};

function getDaysInCurrentMonth() {
  const now = new Date();

  return new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
}

export default function EditEmployeeModal({
  open,
  employee,
  onClose,
  onSuccess,
}: Props) {
  const [form, setForm] = useState({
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
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!employee) return;

    setForm({
      fullName: employee.full_name || "",
      phone: employee.phone || "",
      email: employee.email || "",
      department: employee.department || "",
      designation: employee.designation || "",
      joiningDate: employee.joining_date
        ? String(employee.joining_date).slice(0, 10)
        : "",
      address: employee.address || "",
      status: employee.status || "ACTIVE",
      notes: employee.notes || "",
      monthlySalary: String(employee.monthly_salary ?? 0),
      dailySalary: String(employee.daily_salary ?? 0),
      overtimeHourlyRate: String(employee.overtime_hourly_rate ?? 0),
    });

    setError("");
  }, [employee]);

  if (!open || !employee) return null;

  const monthlySalary = Number(form.monthlySalary || 0);

  const dailySalary = monthlySalary / getDaysInCurrentMonth();

  const overtimeHourlyRate = dailySalary / 8;

  function updateField(name: string, value: string) {
    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    if (!employee) return;

    if (
      !form.fullName.trim() ||
      !form.phone.trim() ||
      !form.department.trim() ||
      !form.designation.trim()
    ) {
      setError("Please fill in all required fields.");
      return;
    }

    if (!Number.isFinite(monthlySalary) || monthlySalary < 0) {
      setError("Please enter a valid monthly salary.");
      return;
    }

    const calculatedDailySalary = monthlySalary / getDaysInCurrentMonth();

    const calculatedOvertimeRate = calculatedDailySalary / 8;

    setLoading(true);

    try {
      const response = await fetch(`/api/employees/${employee.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...form,
          monthlySalary,
          dailySalary: calculatedDailySalary,
          overtimeHourlyRate: calculatedOvertimeRate,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to update employee.");
      }

      onSuccess();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  const inputClass =
    "w-full rounded-xl border border-white/10 bg-[#0B1120] px-4 py-3 text-sm text-white outline-none transition focus:border-cyan-400";

  const readOnlyClass =
    "w-full cursor-not-allowed rounded-xl border border-white/10 bg-slate-800/70 px-4 py-3 text-sm text-emerald-400 outline-none";

  const labelClass = "mb-2 block text-sm font-medium text-slate-300";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-white/10 bg-[#111827] shadow-2xl">
        {/* Header */}
        <div className="sticky top-0 flex items-center justify-between border-b border-white/10 bg-[#111827] px-6 py-5">
          <div>
            <h2 className="text-xl font-semibold text-white">Edit Employee</h2>
            <p className="mt-1 text-sm text-slate-400">
              Employee Code: {employee.employee_code}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-6">
          {error && (
            <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400">
              {error}
            </div>
          )}

          <div className="grid gap-5 sm:grid-cols-2">
            {/* Full Name */}
            <div>
              <label className={labelClass}>Full Name *</label>
              <input
                className={inputClass}
                value={form.fullName}
                onChange={(e) => updateField("fullName", e.target.value)}
                required
              />
            </div>

            {/* Phone */}
            <div>
              <label className={labelClass}>Phone *</label>
              <input
                className={inputClass}
                value={form.phone}
                onChange={(e) => updateField("phone", e.target.value)}
                required
              />
            </div>

            {/* Email */}
            <div>
              <label className={labelClass}>Email</label>
              <input
                type="email"
                className={inputClass}
                value={form.email}
                onChange={(e) => updateField("email", e.target.value)}
              />
            </div>

            {/* Department */}
            <div>
              <label className={labelClass}>Department *</label>
              <select
                className={inputClass}
                value={form.department}
                onChange={(e) => updateField("department", e.target.value)}
                required
              >
                {![
                  "Management",
                  "Sales",
                  "Installation",
                  "Service",
                  "Accounts",
                  "Inventory",
                  "Administration",
                ].includes(form.department) && (
                  <option value={form.department}>{form.department}</option>
                )}

                {[
                  "Management",
                  "Sales",
                  "Installation",
                  "Service",
                  "Accounts",
                  "Inventory",
                  "Administration",
                  "worker",
                ].map((department) => (
                  <option key={department} value={department}>
                    {department}
                  </option>
                ))}
              </select>
            </div>

            {/* Designation */}
            <div>
              <label className={labelClass}>Designation *</label>
              <input
                className={inputClass}
                value={form.designation}
                onChange={(e) => updateField("designation", e.target.value)}
                required
              />
            </div>

            {/* Joining Date */}
            <div>
              <label className={labelClass}>Joining Date</label>
              <input
                type="date"
                className={inputClass}
                value={form.joiningDate}
                onChange={(e) => updateField("joiningDate", e.target.value)}
              />
            </div>

            {/* Status */}
            <div>
              <label className={labelClass}>Status</label>
              <select
                className={inputClass}
                value={form.status}
                onChange={(e) => updateField("status", e.target.value)}
              >
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </select>
            </div>

            {/* Address */}
            <div>
              <label className={labelClass}>Address</label>
              <input
                className={inputClass}
                value={form.address}
                onChange={(e) => updateField("address", e.target.value)}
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
                className={inputClass}
                value={form.monthlySalary}
                onChange={(e) => updateField("monthlySalary", e.target.value)}
              />
              <p className="mt-1 text-xs text-slate-500">
                Enter the employee's monthly salary.
              </p>
            </div>

            {/* Daily Salary */}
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

            {/* Overtime Hourly Rate */}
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
          </div>

          {/* Notes */}
          <div>
            <label className={labelClass}>Notes</label>
            <textarea
              rows={3}
              className={inputClass}
              value={form.notes}
              onChange={(e) => updateField("notes", e.target.value)}
            />
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-3 border-t border-white/10 pt-5">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="rounded-xl border border-white/10 px-5 py-3 text-sm text-slate-300 hover:bg-white/5"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-2 rounded-xl bg-cyan-500 px-5 py-3 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
            >
              {loading && <Loader2 size={16} className="animate-spin" />}
              {loading ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
