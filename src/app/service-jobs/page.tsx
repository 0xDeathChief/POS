
"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Search,
  Plus,
  Download,
  X,
  Wrench,
  CalendarDays,
  CheckCircle2,
  Wallet,
  Clock,
  RefreshCw,
} from "lucide-react";
import { toast } from "react-toastify";

import JobCard, {
  type ServiceJob,
} from "@/components/jobs/job-card";

import JobForm, {
  type Customer,
  type JobFormData,
} from "@/components/jobs/job-form";

type JobStats = {
  totalJobs: number;
  pendingJobs: number;
  scheduledJobs: number;
  inProgressJobs: number;
  completedJobs: number;
  cancelledJobs: number;
  completedRevenue: number;
};

const emptyForm: JobFormData = {
  customer_id: "",
  service_type: "",
  equipment: "",
  problem_description: "",
  service_address: "",
  scheduled_date: "",
  technician: "",
  labor_cost: "0",
  parts_cost: "0",
  status: "Pending",
  notes: "",
};

const emptyStats: JobStats = {
  totalJobs: 0,
  pendingJobs: 0,
  scheduledJobs: 0,
  inProgressJobs: 0,
  completedJobs: 0,
  cancelledJobs: 0,
  completedRevenue: 0,
};

const statuses = [
  "All",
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

export default function JobsPage() {
  const [jobs, setJobs] = useState<ServiceJob[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [stats, setStats] = useState<JobStats>(emptyStats);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [updatingStatusId, setUpdatingStatusId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const [search, setSearch] = useState("");
  const [activeStatus, setActiveStatus] = useState("All");

  const [showForm, setShowForm] = useState(false);
  const [editingJob, setEditingJob] = useState<ServiceJob | null>(null);
  const [form, setForm] = useState<JobFormData>(emptyForm);

  // Load service jobs and customers
  const loadData = useCallback(async () => {
    try {
      setLoading(true);

      const [jobResponse, customerResponse] = await Promise.all([
        fetch("/api/service-jobs", { cache: "no-store" }),
        fetch("/api/customers", { cache: "no-store" }),
      ]);

      const jobData = await jobResponse.json();
      const customerData = await customerResponse.json();

      if (!jobResponse.ok) {
        throw new Error(jobData.error || "Could not load service jobs.");
      }

      if (!customerResponse.ok) {
        throw new Error(customerData.error || "Could not load customers.");
      }

      setJobs(jobData.jobs || []);

      setStats({
        ...emptyStats,
        ...(jobData.stats || {}),
      });

      setCustomers(customerData.customers || []);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Search and filter jobs
  const filteredJobs = useMemo(() => {
    const value = search.toLowerCase().trim();

    return jobs.filter((job) => {
      const matchesSearch =
        !value ||
        [
          job.job_no,
          job.customer_name,
          job.customer_phone,
          job.service_type,
          job.technician,
          job.equipment,
        ]
          .join(" ")
          .toLowerCase()
          .includes(value);

      const matchesStatus =
        activeStatus === "All" || job.status === activeStatus;

      return matchesSearch && matchesStatus;
    });
  }, [jobs, search, activeStatus]);

  function updateField<K extends keyof JobFormData>(
    field: K,
    value: JobFormData[K]
  ) {
    setForm((prev) => ({
      ...prev,
      [field]: value,
    }));
  }

  function openAddForm() {
    setEditingJob(null);
    setForm(emptyForm);
    setShowForm(true);
  }

  function openEditForm(job: ServiceJob) {
    setEditingJob(job);

    setForm({
      customer_id: String(job.customer_id),
      service_type: job.service_type,
      equipment: job.equipment || "",
      problem_description: job.problem_description || "",
      service_address: job.service_address || "",
      scheduled_date: job.scheduled_date
        ? String(job.scheduled_date).slice(0, 10)
        : "",
      technician: job.technician || "",
      labor_cost: String(job.labor_cost ?? 0),
      parts_cost: String(job.parts_cost ?? 0),
      status: job.status,
      notes: job.notes || "",
    });

    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditingJob(null);
    setForm(emptyForm);
  }

  // Create or update service job
  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (saving) return;

    try {
      setSaving(true);

      const payload = {
        customer_id: Number(form.customer_id),
        service_type: form.service_type.trim(),
        equipment: form.equipment.trim(),
        problem_description: form.problem_description.trim(),
        service_address: form.service_address.trim(),
        scheduled_date: form.scheduled_date || null,
        technician: form.technician.trim(),
        labor_cost: Number(form.labor_cost || 0),
        parts_cost: Number(form.parts_cost || 0),
        status: form.status,
        notes: form.notes.trim(),
      };

      const response = await fetch("/api/service-jobs", {
        method: editingJob ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(
          editingJob ? { id: editingJob.id, ...payload } : payload
        ),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error ||
            (editingJob
              ? "Could not update service job."
              : "Could not create service job.")
        );
      }

      closeForm();

      toast.success(
        editingJob
          ? "Service job updated successfully!"
          : "Service job created successfully!"
      );

      await loadData();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Something went wrong."
      );
    } finally {
      setSaving(false);
    }
  }

  // Update status
  async function handleStatusChange(job: ServiceJob, newStatus: string) {
    if (job.status === newStatus || updatingStatusId !== null) return;

    const previousStatus = job.status;

    setUpdatingStatusId(job.id);

    setJobs((prev) =>
      prev.map((item) =>
        item.id === job.id ? { ...item, status: newStatus } : item
      )
    );

    try {
      const response = await fetch("/api/service-jobs", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          id: job.id,
          status: newStatus,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not update status.");
      }

      toast.success("Service job status updated!");
      await loadData();
    } catch (error) {
      setJobs((prev) =>
        prev.map((item) =>
          item.id === job.id
            ? { ...item, status: previousStatus }
            : item
        )
      );

      toast.error(
        error instanceof Error ? error.message : "Could not update status."
      );
    } finally {
      setUpdatingStatusId(null);
    }
  }

  // Delete service job
  async function permanentlyDelete(job: ServiceJob) {
    try {
      setDeletingId(job.id);

      const response = await fetch(`/api/service-jobs?id=${job.id}`, {
        method: "DELETE",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not delete service job.");
      }

      toast.success("Service job deleted successfully!");
      await loadData();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not delete service job."
      );
    } finally {
      setDeletingId(null);
    }
  }

  function handleDelete(job: ServiceJob) {
    if (deletingId !== null) return;

    toast(
      ({ closeToast }) => (
        <div className="space-y-3">
          <p className="font-semibold text-white">
            Delete {job.job_no}?
          </p>

          <p className="text-sm leading-relaxed text-gray-300">
            Are you sure you want to permanently delete this service job?
            This action cannot be undone.
          </p>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={closeToast}
              className="rounded-lg border border-white/20 px-3 py-2 text-sm text-white hover:bg-white/10"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={() => {
                closeToast();
                permanentlyDelete(job);
              }}
              className="rounded-lg bg-red-500 px-3 py-2 text-sm font-semibold text-white hover:bg-red-400"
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

  // Export service jobs to CSV
  function exportCSV() {
    if (!jobs.length) {
      toast.info("There are no service jobs to export.");
      return;
    }

    const headers = [
      "Job No",
      "Customer",
      "Phone",
      "Service Type",
      "Equipment",
      "Technician",
      "Scheduled Date",
      "Labor Cost",
      "Parts Cost",
      "Total Cost",
      "Status",
    ];

    const escapeCSV = (value: unknown) => {
      let text = String(value ?? "");

      if (/^[\s]*[=+\-@]/.test(text)) {
        text = "'" + text;
      }

      return `"${text.replace(/"/g, '""')}"`;
    };

    const rows = jobs.map((job) => [
      job.job_no,
      job.customer_name,
      job.customer_phone,
      job.service_type,
      job.equipment,
      job.technician,
      job.scheduled_date,
      job.labor_cost,
      job.parts_cost,
      job.total_cost,
      job.status,
    ]);

    const csv = [headers, ...rows]
      .map((row) => row.map(escapeCSV).join(","))
      .join("\r\n");

    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `AirDesk_Service_Jobs_${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;

    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);

    toast.success("Service jobs exported successfully!");
  }

  const statCards = [
    {
      label: "Total Jobs",
      value: stats.totalJobs,
      icon: Wrench,
      color: "text-blue-400",
    },
    {
      label: "Pending",
      value: stats.pendingJobs,
      icon: Clock,
      color: "text-yellow-400",
    },
    {
      label: "Scheduled",
      value: stats.scheduledJobs,
      icon: CalendarDays,
      color: "text-blue-400",
    },
    {
      label: "In Progress",
      value: stats.inProgressJobs,
      icon: RefreshCw,
      color: "text-cyan-400",
    },
    {
      label: "Completed",
      value: stats.completedJobs,
      icon: CheckCircle2,
      color: "text-green-400",
    },
  ];

  return (
    <div className="min-h-screen space-y-6 bg-[#0b1120] p-4 text-white md:p-8">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Service Jobs
          </h1>
          <p className="mt-1 text-sm text-gray-400">
            Manage HVAC maintenance, repairs and service appointments.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={exportCSV}
            disabled={jobs.length === 0}
            className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-medium text-gray-200 transition hover:bg-white/10 disabled:opacity-40"
          >
            <Download size={17} />
            Export CSV
          </button>

          <button
            type="button"
            onClick={openAddForm}
            className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-500"
          >
            <Plus size={18} />
            New Service Job
          </button>
        </div>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {statCards.map((stat) => {
          const Icon = stat.icon;

          return (
            <div
              key={stat.label}
              className="rounded-2xl border border-white/10 bg-[#121b2d] p-5"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm text-gray-400">{stat.label}</p>
                <Icon size={19} className={stat.color} />
              </div>

              <h2 className="mt-3 text-2xl font-bold">
                {loading ? "..." : stat.value}
              </h2>
            </div>
          );
        })}
      </div>

      {/* Additional Statistics */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-white/10 bg-[#121b2d] p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-400">Completed Revenue</p>
            <Wallet size={19} className="text-green-400" />
          </div>

          <h2 className="mt-3 text-xl font-bold">
            {loading ? "..." : money(Number(stats.completedRevenue))}
          </h2>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#121b2d] p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-400">Cancelled Jobs</p>
            <X size={19} className="text-red-400" />
          </div>

          <h2 className="mt-3 text-xl font-bold">
            {loading ? "..." : stats.cancelledJobs}
          </h2>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="rounded-2xl border border-white/10 bg-[#121b2d] p-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-md">
            <Search
              size={18}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500"
            />

            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search job, customer, phone..."
              className="w-full rounded-xl border border-white/10 bg-[#0b1120] py-3 pl-11 pr-4 text-sm text-white outline-none transition focus:border-blue-500"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {statuses.map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setActiveStatus(status)}
                className={`rounded-lg px-3 py-2 text-xs font-medium transition ${
                  activeStatus === status
                    ? "bg-blue-600 text-white"
                    : "border border-white/10 bg-white/5 text-gray-400 hover:bg-white/10 hover:text-white"
                }`}
              >
                {status}

                {status === "All" && (
                  <span className="ml-1 opacity-70">{jobs.length}</span>
                )}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Add / Edit Form */}
      {showForm && (
        <JobForm
          customers={customers}
          form={form}
          editingJob={editingJob}
          saving={saving}
          onClose={closeForm}
          onSubmit={handleSubmit}
          onChange={updateField}
        />
      )}

      {/* Service Jobs Table */}
      <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#121b2d]">
        <div className="border-b border-white/10 px-5 py-4">
          <h2 className="font-semibold">Service Job Records</h2>

          <p className="mt-1 text-xs text-gray-400">
            Showing {filteredJobs.length} of {jobs.length} jobs
          </p>
        </div>

        {loading ? (
          <div className="p-12 text-center text-gray-400">
            Loading service jobs...
          </div>
        ) : filteredJobs.length === 0 ? (
          <div className="p-12 text-center">
            <Wrench size={35} className="mx-auto mb-3 text-gray-500" />

            <p className="font-medium text-white">
              {search || activeStatus !== "All"
                ? "No matching service jobs"
                : "No service jobs found"}
            </p>

            <p className="mt-1 text-sm text-gray-500">
              Try changing your search or create a new job.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1050px] text-left text-sm">
              <thead className="bg-white/[0.03] text-xs uppercase text-gray-400">
                <tr>
                  <th className="px-5 py-4">Job Details</th>
                  <th className="px-5 py-4">Customer</th>
                  <th className="px-5 py-4">Service</th>
                  <th className="px-5 py-4">Schedule</th>
                  <th className="px-5 py-4">Total Cost</th>
                  <th className="px-5 py-4">Status</th>
                  <th className="px-5 py-4 text-right">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-white/5">
                {filteredJobs.map((job) => (
                  <JobCard
                    key={job.id}
                    job={job}
                    updatingStatus={updatingStatusId !== null}
                    deleting={deletingId === job.id}
                    onStatusChange={handleStatusChange}
                    onEdit={openEditForm}
                    onDelete={handleDelete}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-gray-500">
        <span>
          Showing {filteredJobs.length} of {jobs.length} service jobs
        </span>

        <span>{stats.cancelledJobs} cancelled jobs</span>
      </div>
    </div>
  );
}
