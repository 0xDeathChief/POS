
"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Printer,
  Wrench,
  User,
  Phone,
  MapPin,
  CalendarDays,
  ClipboardList,
} from "lucide-react";
import { toast } from "react-toastify";

type ServiceJob = {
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

const money = (value: number) =>
  `৳${Number(value || 0).toLocaleString("en-BD", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

function formatDate(value: string | null) {
  if (!value) return "Not specified";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return String(value).slice(0, 10);
  }

  return date.toLocaleDateString("en-GB");
}

export default function ServiceJobDetailsPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;

  const [job, setJob] = useState<ServiceJob | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadJob() {
      try {
        setLoading(true);

        const response = await fetch(`/api/service-jobs?id=${id}`);
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Could not load service job.");
        }

        setJob(data.job);
      } catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : "Something went wrong."
        );
      } finally {
        setLoading(false);
      }
    }

    if (id) loadJob();
  }, [id]);

  const statusStyle: Record<string, string> = {
    Pending: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20",
    Scheduled: "bg-blue-500/10 text-blue-400 border-blue-500/20",
    "In Progress": "bg-cyan-500/10 text-cyan-400 border-cyan-500/20",
    Completed: "bg-green-500/10 text-green-400 border-green-500/20",
    Cancelled: "bg-red-500/10 text-red-400 border-red-500/20",
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0b1120] p-8 text-center text-gray-400">
        Loading service job details...
      </div>
    );
  }

  if (!job) {
    return (
      <div className="min-h-screen bg-[#0b1120] p-8 text-center text-white">
        <Wrench size={40} className="mx-auto mb-4 text-gray-500" />
        <h2 className="text-xl font-bold">Service job not found</h2>
        <p className="mt-2 text-sm text-gray-400">
          This service job may have been deleted or does not exist.
        </p>
        <Link
          href="/service-jobs"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold hover:bg-blue-500"
        >
          <ArrowLeft size={17} />
          Back to Service Jobs
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen space-y-6 bg-[#0b1120] p-4 text-white md:p-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <Link
            href="/service-jobs"
            className="mb-4 inline-flex items-center gap-2 text-sm text-gray-400 hover:text-white"
          >
            <ArrowLeft size={16} />
            Back to Service Jobs
          </Link>

          <h1 className="text-3xl font-bold">Service Job Details</h1>
          <p className="mt-1 text-sm text-gray-400">
            Complete information about this service job.
          </p>
        </div>

        <button
          onClick={() => window.print()}
          className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold hover:bg-blue-500 print:hidden"
        >
          <Printer size={17} />
          Print Job Report
        </button>
      </div>

      {/* Job Summary */}
      <div className="rounded-2xl border border-white/10 bg-[#121b2d] p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm text-gray-400">Service Job Number</p>
            <h2 className="mt-1 text-2xl font-bold text-blue-400">
              {job.job_no}
            </h2>
          </div>

          <span
            className={`w-fit rounded-full border px-4 py-2 text-sm font-semibold ${
              statusStyle[job.status] ||
              "border-white/10 bg-white/5 text-gray-300"
            }`}
          >
            {job.status}
          </span>
        </div>

        <div className="mt-6 grid gap-4 border-t border-white/10 pt-6 sm:grid-cols-3">
          <div>
            <p className="text-sm text-gray-400">Service Type</p>
            <p className="mt-2 font-semibold">{job.service_type}</p>
          </div>

          <div>
            <p className="text-sm text-gray-400">Equipment</p>
            <p className="mt-2 font-semibold">
              {job.equipment || "Not specified"}
            </p>
          </div>

          <div>
            <p className="text-sm text-gray-400">Scheduled Date</p>
            <p className="mt-2 flex items-center gap-2 font-semibold">
              <CalendarDays size={16} className="text-blue-400" />
              {formatDate(job.scheduled_date)}
            </p>
          </div>
        </div>
      </div>

      {/* Customer and Technician */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-white/10 bg-[#121b2d] p-6">
          <h2 className="mb-5 flex items-center gap-2 text-lg font-semibold">
            <User className="text-blue-400" size={20} />
            Customer Information
          </h2>

          <div className="space-y-4">
            <div>
              <p className="text-sm text-gray-400">Customer Name</p>
              <p className="mt-1 font-medium">{job.customer_name}</p>
            </div>

            <div>
              <p className="text-sm text-gray-400">Phone Number</p>
              <p className="mt-1 flex items-center gap-2 font-medium">
                <Phone size={15} className="text-blue-400" />
                {job.customer_phone || "Not provided"}
              </p>
            </div>

            <div>
              <p className="text-sm text-gray-400">Service Address</p>
              <p className="mt-1 flex items-start gap-2 font-medium">
                <MapPin
                  size={16}
                  className="mt-1 shrink-0 text-blue-400"
                />
                {job.service_address || "Not provided"}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#121b2d] p-6">
          <h2 className="mb-5 flex items-center gap-2 text-lg font-semibold">
            <Wrench className="text-blue-400" size={20} />
            Technician Information
          </h2>

          <div className="space-y-4">
            <div>
              <p className="text-sm text-gray-400">Assigned Technician</p>
              <p className="mt-1 font-medium">
                {job.technician || "Not assigned"}
              </p>
            </div>

            <div>
              <p className="text-sm text-gray-400">Job Created</p>
              <p className="mt-1 font-medium">
                {formatDate(job.created_at)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Problem Description */}
      <div className="rounded-2xl border border-white/10 bg-[#121b2d] p-6">
        <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold">
          <ClipboardList className="text-blue-400" size={20} />
          Problem Description
        </h2>

        <p className="whitespace-pre-wrap text-sm leading-7 text-gray-300">
          {job.problem_description || "No problem description provided."}
        </p>
      </div>

      {/* Cost Information */}
      <div className="rounded-2xl border border-white/10 bg-[#121b2d] p-6">
        <h2 className="mb-5 text-lg font-semibold">Service Cost Breakdown</h2>

        <div className="space-y-4">
          <div className="flex justify-between gap-4 text-sm">
            <span className="text-gray-400">Labor Cost</span>
            <span className="font-medium">{money(job.labor_cost)}</span>
          </div>

          <div className="flex justify-between gap-4 text-sm">
            <span className="text-gray-400">Parts Cost</span>
            <span className="font-medium">{money(job.parts_cost)}</span>
          </div>

          <div className="border-t border-white/10 pt-4">
            <div className="flex justify-between gap-4">
              <span className="font-semibold">Total Service Cost</span>
              <span className="text-xl font-bold text-blue-400">
                {money(job.total_cost)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Notes */}
      <div className="rounded-2xl border border-white/10 bg-[#121b2d] p-6">
        <h2 className="mb-4 text-lg font-semibold">Additional Notes</h2>

        <p className="whitespace-pre-wrap text-sm leading-7 text-gray-300">
          {job.notes || "No additional notes."}
        </p>
      </div>

      <style jsx global>{`
        @media print {
          body {
            background: white !important;
            color: black !important;
          }

          .app-sidebar,
          .app-topbar {
            display: none !important;
          }

          .app-main,
          .app-page-content,
          .app-shell {
            margin: 0 !important;
            padding: 0 !important;
            width: 100% !important;
            background: white !important;
          }

          body * {
            visibility: visible;
          }

          button,
          a {
            print-color-adjust: exact;
          }

          @page {
            size: A4;
            margin: 15mm;
          }
        }
      `}</style>
    </div>
  );
}
