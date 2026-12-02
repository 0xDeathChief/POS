import Link from "next/link";
import { CalendarDays, Eye, Pencil, Phone, Trash2 } from "lucide-react";

export type ServiceJob = {
  id: number;
  job_no: string;
  customer_id: number;
  customer_name: string;
  customer_phone: string | null;
  service_type: string;
  equipment: string | null;
  problem_description: string | null;
  service_address: string | null;
  scheduled_date: string | null;
  technician: string | null;
  labor_cost: number;
  parts_cost: number;
  total_cost: number;
  status: string;
  notes: string | null;
  created_at: string;
};

type JobCardProps = {
  job: ServiceJob;
  updatingStatus: boolean;
  deleting: boolean;
  onStatusChange: (job: ServiceJob, status: string) => void;
  onEdit: (job: ServiceJob) => void;
  onDelete: (job: ServiceJob) => void;
};

const statuses = [
  "Pending",
  "Scheduled",
  "In Progress",
  "Completed",
  "Cancelled",
];

const statusClass: Record<string, string> = {
  Pending: "job-status pending",
  Scheduled: "job-status scheduled",
  "In Progress": "job-status in-progress",
  Completed: "job-status completed",
  Cancelled: "job-status cancelled",
};

const money = (value: number) =>
  `৳${Number(value || 0).toLocaleString("en-BD", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

function formatDate(value: string | null) {
  if (!value) return "Not scheduled";

  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);

  return Number.isNaN(date.getTime())
    ? "Not scheduled"
    : date.toLocaleDateString("en-GB");
}

export default function JobCard({
  job,
  updatingStatus,
  deleting,
  onStatusChange,
  onEdit,
  onDelete,
}: JobCardProps) {
  return (
    <tr className="service-job-row">
      <td>
        <div className="job-number-cell">
          <span className="job-number">{job.job_no}</span>
          <span className="job-secondary">
            {job.equipment || "No equipment specified"}
          </span>
        </div>
      </td>

      <td>
        <div className="job-customer-cell">
          <span className="job-customer-name">{job.customer_name}</span>
          <span className="job-secondary job-phone">
            <Phone size={12} />
            {job.customer_phone || "No phone"}
          </span>
        </div>
      </td>

      <td>
        <div className="job-service-cell">
          <span className="job-service-name">{job.service_type}</span>
          <span className="job-secondary">
            {job.technician || "No technician assigned"}
          </span>
        </div>
      </td>

      <td>
        <span className="job-date">
          <CalendarDays size={14} />
          {formatDate(job.scheduled_date)}
        </span>
      </td>

      <td>
        <span className="job-cost">{money(Number(job.total_cost))}</span>
      </td>

      <td>
        <select
          value={job.status}
          disabled={updatingStatus}
          onChange={(e) => onStatusChange(job, e.target.value)}
          className={statusClass[job.status] || "job-status"}
        >
          {statuses.map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>
      </td>

      <td>
        <div className="job-actions">
          <Link
            href={`/service-jobs/${job.id}`}
            title="View Details"
            className="job-action-button view"
          >
            <Eye size={16} />
          </Link>

          <button
            type="button"
            onClick={() => onEdit(job)}
            title="Edit"
            className="job-action-button edit"
          >
            <Pencil size={16} />
          </button>

          <button
            type="button"
            onClick={() => onDelete(job)}
            title="Delete"
            disabled={deleting}
            className="job-action-button delete"
          >
            <Trash2 size={16} />
          </button>
        </div>
      </td>
    </tr>
  );
}
