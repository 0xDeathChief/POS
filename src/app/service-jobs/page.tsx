
"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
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
  Trash2,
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
    void loadData();
  }, [loadData]);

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
        <div className="job-delete-toast">
          <div className="job-delete-heading">
            <div className="job-delete-icon">
              <Trash2Icon />
            </div>

            <div>
              <h3>Delete {job.job_no}?</h3>
              <p>
                Are you sure you want to permanently delete this service job?
                This action cannot be undone.
              </p>
            </div>
          </div>

          <div className="job-delete-actions">
            <button
              type="button"
              onClick={closeToast}
              className="job-delete-cancel"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={() => {
                closeToast();
                void permanentlyDelete(job);
              }}
              className="job-delete-confirm"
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
      color: "blue",
    },
    {
      label: "Pending",
      value: stats.pendingJobs,
      icon: Clock,
      color: "amber",
    },
    {
      label: "Scheduled",
      value: stats.scheduledJobs,
      icon: CalendarDays,
      color: "violet",
    },
    {
      label: "In Progress",
      value: stats.inProgressJobs,
      icon: RefreshCw,
      color: "cyan",
    },
    {
      label: "Completed",
      value: stats.completedJobs,
      icon: CheckCircle2,
      color: "green",
    },
  ];

  return (
    <main className="service-jobs-page">
      <div className="service-jobs-header">
        <div>
          <span className="section-kicker">
            <span className="section-kicker-dot" />
            HVAC operations
          </span>

          <h1 className="service-jobs-title">Service Jobs</h1>

          <p className="service-jobs-description">
            Manage HVAC maintenance, repairs and service appointments.
          </p>
        </div>

        <div className="service-jobs-header-actions">
          <button
            type="button"
            onClick={exportCSV}
            disabled={jobs.length === 0}
            className="btn-secondary service-jobs-export"
          >
            <Download size={17} />
            Export CSV
          </button>

          <button
            type="button"
            onClick={openAddForm}
            className="btn-primary service-jobs-add"
          >
            <Plus size={18} />
            New Service Job
          </button>
        </div>
      </div>

      <section className="service-jobs-stats">
        {statCards.map((stat) => {
          const Icon = stat.icon;

          return (
            <article
              key={stat.label}
              className={`metric-card metric-${stat.color} service-jobs-metric`}
            >
              <div className="metric-top">
                <span>{stat.label}</span>
                <span className="metric-icon">
                  <Icon size={20} />
                </span>
              </div>

              <strong>{loading ? "..." : stat.value}</strong>
              <small>Service job records</small>
            </article>
          );
        })}
      </section>

      <section className="service-jobs-secondary-stats">
        <article className="service-jobs-revenue glass-panel">
          <div className="service-jobs-secondary-icon revenue">
            <Wallet size={21} />
          </div>

          <div>
            <p>Completed Revenue</p>
            <strong>
              {loading ? "..." : money(Number(stats.completedRevenue))}
            </strong>
            <small>Revenue from completed jobs</small>
          </div>
        </article>

        <article className="service-jobs-revenue glass-panel">
          <div className="service-jobs-secondary-icon cancelled">
            <X size={21} />
          </div>

          <div>
            <p>Cancelled Jobs</p>
            <strong>
              {loading ? "..." : stats.cancelledJobs}
            </strong>
            <small>Cancelled service records</small>
          </div>
        </article>
      </section>

      <section className="service-jobs-filter-panel glass-panel">
        <div className="service-jobs-toolbar">
          <div className="service-jobs-search">
            <Search size={18} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search job, customer, phone..."
              aria-label="Search service jobs"
            />
          </div>

          <div className="service-jobs-status-filters">
            {statuses.map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setActiveStatus(status)}
                className={
                  activeStatus === status
                    ? "service-jobs-filter active"
                    : "service-jobs-filter"
                }
              >
                {status}

                {status === "All" && (
                  <span>{jobs.length}</span>
                )}
              </button>
            ))}
          </div>
        </div>
      </section>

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

      <section className="service-jobs-table-panel glass-panel">
        <div className="service-jobs-table-heading">
          <div>
            <h2>Service Job Records</h2>
            <p>View and manage all service jobs</p>
          </div>

          <span className="service-jobs-record-count">
            {filteredJobs.length} of {jobs.length} jobs
          </span>
        </div>

        {loading ? (
          <div className="service-jobs-empty">
            Loading service jobs...
          </div>
        ) : filteredJobs.length === 0 ? (
          <div className="service-jobs-empty">
            <div className="service-jobs-empty-icon">
              <Wrench size={26} />
            </div>

            <strong>
              {search || activeStatus !== "All"
                ? "No matching service jobs"
                : "No service jobs found"}
            </strong>

            <span>
              Try changing your search or create a new job.
            </span>
          </div>
        ) : (
          <div className="table-scroll service-jobs-table-scroll">
            <table className="data-table service-jobs-table">
              <thead>
                <tr>
                  <th>Job Details</th>
                  <th>Customer</th>
                  <th>Service</th>
                  <th>Schedule</th>
                  <th>Total Cost</th>
                  <th>Status</th>
                  <th className="service-jobs-actions-heading">Actions</th>
                </tr>
              </thead>

              <tbody>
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
      </section>

      <div className="service-jobs-footer">
        <span>
          Showing {filteredJobs.length} of {jobs.length} service jobs
        </span>

        <span>{stats.cancelledJobs} cancelled jobs</span>
      </div>
    </main>
  );
}

function Trash2Icon() {
  return <X size={21} />;
}
