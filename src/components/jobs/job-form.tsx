
"use client";

import { X, Wrench } from "lucide-react";
import type { ServiceJob } from "./job-card";

export type Customer = {
  id: number;
  name: string;
  phone: string | null;
  address: string | null;
};

export type JobFormData = {
  customer_id: string;
  service_type: string;
  equipment: string;
  problem_description: string;
  service_address: string;
  scheduled_date: string;
  technician: string;
  labor_cost: string;
  parts_cost: string;
  status: string;
  notes: string;
};

type JobFormProps = {
  customers: Customer[];
  form: JobFormData;
  editingJob: ServiceJob | null;
  saving: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
  onChange: <K extends keyof JobFormData>(
    field: K,
    value: JobFormData[K]
  ) => void;
};

const statuses = [
  "Pending",
  "Scheduled",
  "In Progress",
  "Completed",
  "Cancelled",
];

const money = (value: number) =>
  `৳${Number(value || 0).toLocaleString("en-BD", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const inputClass =
  "w-full rounded-xl border border-white/10 bg-[#0b1120] px-4 py-3 text-sm text-white outline-none transition focus:border-blue-500";

export default function JobForm({
  customers,
  form,
  editingJob,
  saving,
  onClose,
  onSubmit,
  onChange,
}: JobFormProps) {
  const calculatedTotal =
    Number(form.labor_cost || 0) + Number(form.parts_cost || 0);

  return (
    <div className="rounded-2xl border border-white/10 bg-[#121b2d] shadow-xl">
      <div className="flex items-center justify-between border-b border-white/10 p-5">
        <div>
          <h2 className="text-xl font-bold">
            {editingJob ? "Edit Service Job" : "Create Service Job"}
          </h2>
          <p className="mt-1 text-sm text-gray-400">
            Enter the service job information below.
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-2 text-gray-400 transition hover:bg-white/10 hover:text-white"
        >
          <X size={20} />
        </button>
      </div>

      <form onSubmit={onSubmit} className="space-y-5 p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-2 block text-sm text-gray-300">
              Customer *
            </label>

            <select
              required
              value={form.customer_id}
              onChange={(e) => {
                const selected = customers.find(
                  (customer) => customer.id === Number(e.target.value)
                );

                onChange("customer_id", e.target.value);

                if (selected?.address && !form.service_address) {
                  onChange("service_address", selected.address);
                }
              }}
              className={inputClass}
            >
              <option value="">Select customer</option>

              {customers.map((customer) => (
                <option key={customer.id} value={customer.id}>
                  {customer.name}
                  {customer.phone ? ` - ${customer.phone}` : ""}
                </option>
              ))}
            </select>

            {customers.length === 0 && (
              <p className="mt-2 text-xs text-yellow-400">
                Add a customer before creating a service job.
              </p>
            )}
          </div>

          <div>
            <label className="mb-2 block text-sm text-gray-300">
              Service Type *
            </label>
            <input
              required
              value={form.service_type}
              onChange={(e) => onChange("service_type", e.target.value)}
              placeholder="e.g. AC Repair, Installation"
              className={inputClass}
            />
          </div>

          <div>
            <label className="mb-2 block text-sm text-gray-300">
              Equipment
            </label>
            <input
              value={form.equipment}
              onChange={(e) => onChange("equipment", e.target.value)}
              placeholder="e.g. 2 Ton Split AC"
              className={inputClass}
            />
          </div>

          <div>
            <label className="mb-2 block text-sm text-gray-300">
              Technician
            </label>
            <input
              value={form.technician}
              onChange={(e) => onChange("technician", e.target.value)}
              placeholder="Technician name"
              className={inputClass}
            />
          </div>

          <div>
            <label className="mb-2 block text-sm text-gray-300">
              Scheduled Date
            </label>
            <input
              type="date"
              value={form.scheduled_date}
              onChange={(e) => onChange("scheduled_date", e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label className="mb-2 block text-sm text-gray-300">
              Status
            </label>
            <select
              value={form.status}
              onChange={(e) => onChange("status", e.target.value)}
              className={inputClass}
            >
              {statuses.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-2 block text-sm text-gray-300">
              Labor Cost (৳)
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={form.labor_cost}
              onChange={(e) => onChange("labor_cost", e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label className="mb-2 block text-sm text-gray-300">
              Parts Cost (৳)
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={form.parts_cost}
              onChange={(e) => onChange("parts_cost", e.target.value)}
              className={inputClass}
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-2 block text-sm text-gray-300">
              Service Address
            </label>
            <input
              value={form.service_address}
              onChange={(e) => onChange("service_address", e.target.value)}
              placeholder="Service location"
              className={inputClass}
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-2 block text-sm text-gray-300">
              Problem Description
            </label>
            <textarea
              rows={3}
              value={form.problem_description}
              onChange={(e) =>
                onChange("problem_description", e.target.value)
              }
              placeholder="Describe the issue..."
              className={inputClass}
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-2 block text-sm text-gray-300">
              Notes
            </label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => onChange("notes", e.target.value)}
              placeholder="Additional notes..."
              className={inputClass}
            />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-blue-500/20 bg-blue-500/5 p-4">
          <div>
            <p className="text-sm text-gray-400">Total Service Cost</p>
            <p className="mt-1 text-2xl font-bold text-blue-400">
              {money(calculatedTotal)}
            </p>
          </div>
          <Wrench className="text-blue-400" size={28} />
        </div>

        <div className="flex justify-end gap-3 border-t border-white/10 pt-5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/10 px-5 py-3 text-sm text-gray-300 transition hover:bg-white/5"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={saving || customers.length === 0}
            className="rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving
              ? "Saving..."
              : editingJob
                ? "Update Job"
                : "Create Job"}
          </button>
        </div>
      </form>
    </div>
  );
}
