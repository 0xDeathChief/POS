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
    value: JobFormData[K],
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
    <section className="job-form-panel glass-panel">
      <div className="job-form-header">
        <div>
          <span className="section-kicker">SERVICE MANAGEMENT</span>
          <h2>{editingJob ? "Edit Service Job" : "Create Service Job"}</h2>
          <p>Enter the service job information below.</p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="job-form-close"
          title="Close form"
        >
          <X size={19} />
        </button>
      </div>

      <form onSubmit={onSubmit} className="job-form">
        <div className="job-form-grid">
          <div className="job-form-field">
            <label>Customer *</label>
            <select
              required
              value={form.customer_id}
              onChange={(e) => {
                const selected = customers.find(
                  (customer) => customer.id === Number(e.target.value),
                );

                onChange("customer_id", e.target.value);

                if (selected?.address && !form.service_address) {
                  onChange("service_address", selected.address);
                }
              }}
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
              <span className="job-form-hint warning">
                Add a customer before creating a service job.
              </span>
            )}
          </div>

          <div className="job-form-field">
            <label>Service Type *</label>
            <input
              required
              value={form.service_type}
              onChange={(e) => onChange("service_type", e.target.value)}
              placeholder="e.g. AC Repair, Installation"
            />
          </div>

          <div className="job-form-field">
            <label>Equipment</label>
            <input
              value={form.equipment}
              onChange={(e) => onChange("equipment", e.target.value)}
              placeholder="e.g. 2 Ton Split AC"
            />
          </div>

          <div className="job-form-field">
            <label>Technician</label>
            <input
              value={form.technician}
              onChange={(e) => onChange("technician", e.target.value)}
              placeholder="Technician name"
            />
          </div>

          <div className="job-form-field">
            <label>Scheduled Date</label>
            <input
              type="date"
              value={form.scheduled_date}
              onChange={(e) => onChange("scheduled_date", e.target.value)}
            />
          </div>

          <div className="job-form-field">
            <label>Status</label>
            <select
              value={form.status}
              onChange={(e) => onChange("status", e.target.value)}
            >
              {statuses.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>

          <div className="job-form-field">
            <label>Labor Cost (৳)</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={form.labor_cost}
              onChange={(e) => onChange("labor_cost", e.target.value)}
              placeholder="0.00"
            />
          </div>

          <div className="job-form-field">
            <label>Parts Cost (৳)</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={form.parts_cost}
              onChange={(e) => onChange("parts_cost", e.target.value)}
              placeholder="0.00"
            />
          </div>

          <div className="job-form-field full-width">
            <label>Service Address</label>
            <input
              value={form.service_address}
              onChange={(e) => onChange("service_address", e.target.value)}
              placeholder="Service location"
            />
          </div>

          <div className="job-form-field full-width">
            <label>Problem Description</label>
            <textarea
              rows={3}
              value={form.problem_description}
              onChange={(e) => onChange("problem_description", e.target.value)}
              placeholder="Describe the issue..."
            />
          </div>

          <div className="job-form-field full-width">
            <label>Notes</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => onChange("notes", e.target.value)}
              placeholder="Additional notes..."
            />
          </div>
        </div>

        <div className="job-total-preview">
          <div>
            <span>Total Service Cost</span>
            <strong>{money(calculatedTotal)}</strong>
            <small>Labor cost + parts cost</small>
          </div>
          <div className="job-total-icon">
            <Wrench size={25} />
          </div>
        </div>

        <div className="job-form-actions">
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancel
          </button>

          <button
            type="submit"
            disabled={saving || customers.length === 0}
            className="btn-primary"
          >
            {saving ? "Saving..." : editingJob ? "Update Job" : "Create Job"}
          </button>
        </div>
      </form>
    </section>
  );
}
