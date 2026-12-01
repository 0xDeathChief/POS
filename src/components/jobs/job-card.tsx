
"use client";

import Link from "next/link";
import {
  CalendarDays,
  Eye,
  Pencil,
  Phone,
  Trash2,
} from "lucide-react";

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

const statusStyle: Record<string, string> = {
  Pending: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20",
  Scheduled: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  "In Progress": "bg-cyan-500/10 text-cyan-400 border-cyan-500/20",
  Completed: "bg-green-500/10 text-green-400 border-green-500/20",
  Cancelled: "bg-red-500/10 text-red-400 border-red-500/20",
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
    <tr className="transition hover:bg-white/[0.02]">
      <td className="px-5 py-4">
        <p className="font-semibold text-blue-400">{job.job_no}</p>
        <p className="mt-1 text-xs text-gray-500">
          {job.equipment || "No equipment specified"}
        </p>
      </td>

      <td className="px-5 py-4">
        <p className="font-medium text-white">{job.customer_name}</p>
        <p className="mt-1 flex items-center gap-1 text-xs text-gray-400">
          <Phone size={12} />
          {job.customer_phone || "No phone"}
        </p>
      </td>

      <td className="px-5 py-4">
        <p className="text-white">{job.service_type}</p>
        <p className="mt-1 max-w-[200px] truncate text-xs text-gray-500">
          {job.technician || "No technician assigned"}
        </p>
      </td>

      <td className="px-5 py-4 text-gray-300">
        <span className="flex items-center gap-2">
          <CalendarDays size={14} className="text-gray-500" />
          {formatDate(job.scheduled_date)}
        </span>
      </td>

      <td className="px-5 py-4 font-semibold text-white">
        {money(Number(job.total_cost))}
      </td>

      <td className="px-5 py-4">
        <select
          value={job.status}
          disabled={updatingStatus}
          onChange={(e) => onStatusChange(job, e.target.value)}
          className={`cursor-pointer rounded-full border px-3 py-2 text-xs font-medium outline-none disabled:cursor-wait disabled:opacity-60 ${
            statusStyle[job.status] ||
            "border-white/10 bg-white/5 text-gray-300"
          }`}
        >
          {statuses.map((status) => (
            <option
              key={status}
              value={status}
              className="bg-[#121b2d] text-white"
            >
              {status}
            </option>
          ))}
        </select>
      </td>

      <td className="px-5 py-4">
        <div className="flex justify-end gap-2">
          <Link
            href={`/service-jobs/${job.id}`}
            title="View Details"
            className="rounded-lg border border-white/10 p-2 text-cyan-400 transition hover:bg-cyan-500/10"
          >
            <Eye size={16} />
          </Link>

          <button
            type="button"
            onClick={() => onEdit(job)}
            title="Edit"
            className="rounded-lg border border-white/10 p-2 text-blue-400 transition hover:bg-blue-500/10"
          >
            <Pencil size={16} />
          </button>

          <button
            type="button"
            onClick={() => onDelete(job)}
            title="Delete"
            disabled={deleting}
            className="rounded-lg border border-white/10 p-2 text-red-400 transition hover:bg-red-500/10 disabled:opacity-40"
          >
            <Trash2 size={16} />
          </button>
        </div>
      </td>
    </tr>
  );
}
