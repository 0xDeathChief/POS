
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  UserRound,
  Phone,
  Mail,
  MapPin,
  BriefcaseBusiness,
  CalendarDays,
  Users,
  UserCheck,
  UserX,
  Clock,
  RefreshCw,
  Loader2,
  FileText,
  Wallet,
  Banknote,
  Timer,
} from "lucide-react";
import { toast } from "react-toastify";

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
  created_at: string;
};

type AttendanceSummary = {
  total_days: number;
  present_days: number | null;
  absent_days: number | null;
  late_days: number | null;
  leave_days: number | null;
};

type OvertimeSummary = {
  total_overtime_hours: number;
  overtime_days: number;
  overtime_hourly_rate: number;
  total_overtime_earnings: number;
};

type Bonus = {
  id: number;
  bonus_month: string;
  bonus_amount: number | string;
  notes: string | null;
  created_at: string;
};

type EmployeeDetailsResponse = {
  success: boolean;
  employee: Employee;
  attendanceSummary: AttendanceSummary;
  overtimeSummary: OvertimeSummary;
  bonuses: Bonus[];
  total_bonus: number;
  message?: string;
};


function formatDate(date: string | null) {
  if (!date) return "Not provided";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) return "Not provided";

  return parsed.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function formatMonth(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);

  return new Date(Date.UTC(year, monthNumber - 1, 1))
    .toLocaleDateString("en-GB", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
}

function formatSalary(value: number | string) {
  return `৳${Number(value || 0).toLocaleString("en-BD", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function DetailItem({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ElementType;
  label: string;
  value: string | null;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="rounded-xl bg-blue-500/10 p-3 text-blue-400">
        <Icon size={19} />
      </div>

      <div className="min-w-0">
        <p className="text-xs text-slate-500">{label}</p>
        <p className="mt-1 break-words text-sm font-medium text-white">
          {value || "Not provided"}
        </p>
      </div>
    </div>
  );
}

export default function EmployeeDetailsPage() {
  const params = useParams();
  const id = params.id as string;

  const [employee, setEmployee] = useState<Employee | null>(null);
  const [attendance, setAttendance] =
    useState<AttendanceSummary | null>(null);

  const [overtime, setOvertime] =
    useState<OvertimeSummary | null>(null);

  const [bonuses, setBonuses] = useState<Bonus[]>([]);
  const [totalBonus, setTotalBonus] = useState(0);

  const [loading, setLoading] = useState(true);
  const fetchDetails = useCallback(async () => {
    try {
      setLoading(true);

      const response = await fetch(
        `/api/employees/${id}/details`,
        { cache: "no-store" }
      );

      const data: EmployeeDetailsResponse = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to load employee details.");
      }

      setEmployee(data.employee);
      setAttendance(data.attendanceSummary);
      setOvertime(data.overtimeSummary);
      setBonuses(data.bonuses || []);
      setTotalBonus(Number(data.total_bonus || 0));
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to load employee details."
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (id) fetchDetails();
  }, [id, fetchDetails]);


  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-slate-400">
        <Loader2 className="mr-2 animate-spin" />
        Loading employee details...
      </div>
    );
  }

  if (!employee) {
    return (
      <div className="p-6 text-center">
        <p className="text-lg font-semibold text-white">
          Employee not found.
        </p>

        <Link
          href="/employees"
          className="mt-4 inline-flex items-center gap-2 text-blue-400"
        >
          <ArrowLeft size={17} />
          Back to Employees
        </Link>
      </div>
    );
  }

  const attendanceCards = [
    {
      label: "Total Days",
      value: attendance?.total_days ?? 0,
      icon: CalendarDays,
      color: "text-blue-400",
    },
    {
      label: "Present",
      value: attendance?.present_days ?? 0,
      icon: UserCheck,
      color: "text-emerald-400",
    },
    {
      label: "Absent",
      value: attendance?.absent_days ?? 0,
      icon: UserX,
      color: "text-red-400",
    },
    {
      label: "Late",
      value: attendance?.late_days ?? 0,
      icon: Clock,
      color: "text-amber-400",
    },
    {
      label: "Leave",
      value: attendance?.leave_days ?? 0,
      icon: FileText,
      color: "text-purple-400",
    },
  ];

  const overtimeCards = [
    {
      label: "Total Overtime",
      value: `${Number(overtime?.total_overtime_hours || 0).toFixed(2)} hrs`,
      icon: Timer,
      color: "text-blue-400",
    },
    {
      label: "Overtime Rate",
      value: formatSalary(overtime?.overtime_hourly_rate || 0),
      icon: Clock,
      color: "text-amber-400",
    },
    {
      label: "Total OT Earnings",
      value: formatSalary(overtime?.total_overtime_earnings || 0),
      icon: Wallet,
      color: "text-emerald-400",
    },
  ];

  return (
    <div className="space-y-6 p-4 md:p-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href="/employees"
            className="mb-3 inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white"
          >
            <ArrowLeft size={16} />
            Back to Employees
          </Link>

          <h1 className="text-2xl font-bold text-white">
            Employee Details
          </h1>

          <p className="mt-1 text-sm text-slate-400">
            Employee profile, attendance, overtime and bonus information.
          </p>
        </div>

        <button
          onClick={fetchDetails}
          className="flex items-center gap-2 rounded-xl border border-white/10 px-4 py-3 text-sm text-slate-300 hover:bg-white/5"
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {/* Employee Profile */}
      <div className="rounded-2xl border border-white/10 bg-[#121B2B] p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-blue-500/10 text-blue-400">
            <UserRound size={38} />
          </div>

          <div className="flex-1">
            <h2 className="text-2xl font-bold text-white">
              {employee.full_name}
            </h2>

            <p className="mt-1 text-sm text-slate-400">
              {employee.employee_code}
            </p>

            <p className="mt-1 text-sm text-slate-400">
              {employee.designation} · {employee.department}
            </p>
          </div>

          <span
            className={`w-fit rounded-full px-4 py-2 text-xs font-semibold ${
              employee.status === "ACTIVE"
                ? "bg-emerald-500/10 text-emerald-400"
                : "bg-amber-500/10 text-amber-400"
            }`}
          >
            {employee.status}
          </span>
        </div>
      </div>

      {/* Salary Information */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-white/10 bg-[#121B2B] p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-400">Monthly Salary</p>
              <p className="mt-3 text-2xl font-bold text-white">
                {formatSalary(employee.monthly_salary)}
              </p>
            </div>

            <div className="rounded-xl bg-emerald-500/10 p-3 text-emerald-400">
              <Wallet size={24} />
            </div>
          </div>

          <p className="mt-2 text-xs text-slate-500">
            Fixed monthly salary
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#121B2B] p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-400">Daily Salary</p>
              <p className="mt-3 text-2xl font-bold text-white">
                {formatSalary(employee.daily_salary)}
              </p>
            </div>

            <div className="rounded-xl bg-blue-500/10 p-3 text-blue-400">
              <Banknote size={24} />
            </div>
          </div>

          <p className="mt-2 text-xs text-slate-500">
            Salary per working day
          </p>
        </div>
      </div>

      {/* Attendance Summary */}
      <div>
        <h3 className="mb-4 text-lg font-semibold text-white">
          Attendance Summary
        </h3>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {attendanceCards.map((card) => {
            const Icon = card.icon;

            return (
              <div
                key={card.label}
                className="rounded-2xl border border-white/10 bg-[#121B2B] p-5"
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm text-slate-400">{card.label}</p>
                  <Icon size={20} className={card.color} />
                </div>

                <p className="mt-3 text-3xl font-bold text-white">
                  {card.value}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Overtime Summary */}
      <div>
        <h3 className="mb-4 text-lg font-semibold text-white">
          Overtime Summary
        </h3>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {overtimeCards.map((card) => {
            const Icon = card.icon;

            return (
              <div
                key={card.label}
                className="rounded-2xl border border-white/10 bg-[#121B2B] p-5"
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm text-slate-400">{card.label}</p>
                  <Icon size={20} className={card.color} />
                </div>

                <p className="mt-3 text-2xl font-bold text-white">
                  {card.value}
                </p>
              </div>
            );
          })}
        </div>

        <p className="mt-2 text-xs text-slate-500">
          Overtime totals are calculated from all recorded attendance entries.
        </p>
      </div>

      {/* Personal and Employment Information */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-white/10 bg-[#121B2B] p-6">
          <h3 className="mb-6 text-lg font-semibold text-white">
            Personal Information
          </h3>

          <div className="space-y-6">
            <DetailItem
              icon={Phone}
              label="Phone Number"
              value={employee.phone}
            />

            <DetailItem
              icon={Mail}
              label="Email Address"
              value={employee.email}
            />

            <DetailItem
              icon={MapPin}
              label="Address"
              value={employee.address}
            />

            <DetailItem
              icon={FileText}
              label="Employee Notes"
              value={employee.notes}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#121B2B] p-6">
          <h3 className="mb-6 text-lg font-semibold text-white">
            Employment Information
          </h3>

          <div className="space-y-6">
            <DetailItem
              icon={BriefcaseBusiness}
              label="Department"
              value={employee.department}
            />

            <DetailItem
              icon={Users}
              label="Designation"
              value={employee.designation}
            />

            <DetailItem
              icon={CalendarDays}
              label="Joining Date"
              value={formatDate(employee.joining_date)}
            />

            <DetailItem
              icon={CalendarDays}
              label="Employee Created"
              value={formatDate(employee.created_at)}
            />
          </div>
        </div>
      </div>
    </div>
  );
}