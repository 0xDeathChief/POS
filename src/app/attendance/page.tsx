"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CalendarDays,
  Users,
  UserCheck,
  UserX,
  Clock,
  RefreshCw,
  Plus,
  Trash2,
  Pencil,
  RotateCcw,
} from "lucide-react";
import { toast } from "react-toastify";

import AttendanceModal from "@/components/attendance/attendance-modal";
import EditAttendanceModal from "@/components/attendance/edit-attendance-modal";

type Attendance = {
  id: number;
  employee_id: number;
  employee_name: string;
  employee_code: string;
  department: string;
  attendance_date: string;
  check_in: string | null;
  check_out: string | null;
  overtime_start: string | null;
  overtime_end: string | null;
  status: "PRESENT" | "ABSENT" | "LATE" | "LEAVE";
  notes: string | null;
};

type Employee = {
  id: number;
  full_name: string;
  employee_code: string;
  department: string;
  status: "ACTIVE" | "INACTIVE";
};

function getToday() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function formatTime(value: string | null) {
  if (!value) return "--";
  return value.slice(0, 5);
}

function getOvertimeDuration(start: string | null, end: string | null) {
  if (!start || !end) return "--";

  const startParts = start.slice(0, 5).split(":").map(Number);
  const endParts = end.slice(0, 5).split(":").map(Number);

  if (
    startParts.length !== 2 ||
    endParts.length !== 2 ||
    startParts.some(Number.isNaN) ||
    endParts.some(Number.isNaN)
  ) {
    return "--";
  }

  const startMinutes = startParts[0] * 60 + startParts[1];
  const endMinutes = endParts[0] * 60 + endParts[1];

  if (endMinutes <= startMinutes) return "--";

  const totalMinutes = endMinutes - startMinutes;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (minutes === 0) return `${hours}h`;
  if (hours === 0) return `${minutes}m`;

  return `${hours}h ${minutes}m`;
}

export default function AttendancePage() {
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [date, setDate] = useState(getToday());

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);

  const [selectedAttendance, setSelectedAttendance] =
    useState<Attendance | null>(null);

  const [deletingId, setDeletingId] = useState<number | null>(null);

  // Attendance reset states
  const [resetEmployeeId, setResetEmployeeId] = useState("");
  const [resetType, setResetType] = useState<"month" | "range">("month");

  const [resetMonth, setResetMonth] = useState(getToday().slice(0, 7));

  const [resetStartDate, setResetStartDate] = useState("");
  const [resetEndDate, setResetEndDate] = useState("");
  const [resetLoading, setResetLoading] = useState(false);

  const fetchAttendance = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(
        `/api/attendance?date=${encodeURIComponent(date)}`,
        { cache: "no-store" },
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to load attendance.");
      }

      setAttendance(result.attendance || []);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Something went wrong.";

      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [date]);

  const fetchEmployees = useCallback(async () => {
    try {
      const response = await fetch("/api/employees", {
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to load employees.");
      }

      setEmployees(
        (result.employees || []).filter(
          (employee: Employee) => employee.status === "ACTIVE",
        ),
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to load employees.",
      );
    }
  }, []);

  useEffect(() => {
    void fetchAttendance();
  }, [fetchAttendance]);

  useEffect(() => {
    void fetchEmployees();
  }, [fetchEmployees]);

  // Refresh the date that was actually saved in the modal.
  const handleAttendanceSuccess = useCallback(
    (savedDate?: string) => {
      if (savedDate && savedDate !== date) {
        setDate(savedDate);
        return;
      }

      void fetchAttendance();
    },
    [date, fetchAttendance],
  );

  function handleEdit(item: Attendance) {
    setSelectedAttendance(item);
    setEditModalOpen(true);
  }

  function handleCloseEdit() {
    setEditModalOpen(false);
    setSelectedAttendance(null);
  }

  async function confirmDelete(item: Attendance) {
    try {
      setDeletingId(item.id);

      const response = await fetch("/api/attendance", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ id: item.id }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to delete attendance.");
      }

      setAttendance((current) =>
        current.filter((record) => record.id !== item.id),
      );

      toast.success("Attendance deleted successfully.");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to delete attendance.",
      );
    } finally {
      setDeletingId(null);
    }
  }

  function handleDelete(item: Attendance) {
    toast(
      ({ closeToast }) => (
        <div className="airdesk-delete-toast">
          <div className="airdesk-delete-confirm">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-rose-500/10 p-3 text-rose-400">
                <Trash2 size={22} />
              </div>

              <div>
                <h3>Delete Attendance?</h3>
                <p>Delete attendance record for {item.employee_name}?</p>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={closeToast}
                className="rounded-lg border border-white/10 px-4 py-2 text-sm text-slate-300 hover:bg-white/5"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={deletingId === item.id}
                onClick={() => {
                  closeToast();
                  void confirmDelete(item);
                }}
                className="rounded-lg bg-rose-500 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-400 disabled:opacity-50"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      ),
      {
        autoClose: false,
        closeOnClick: false,
        closeButton: false,
        draggable: false,
      },
    );
  }

  // Reset attendance for one employee
  async function confirmResetAttendance() {
    if (!resetEmployeeId) {
      toast.error("Please select an employee.");
      return;
    }

    if (resetType === "month" && !resetMonth) {
      toast.error("Please select a month.");
      return;
    }

    if (resetType === "range") {
      if (!resetStartDate || !resetEndDate) {
        toast.error("Please select both dates.");
        return;
      }

      if (resetStartDate > resetEndDate) {
        toast.error("Start date cannot be later than end date.");
        return;
      }
    }

    try {
      setResetLoading(true);

      const body =
        resetType === "month"
          ? {
              action: "reset",
              employeeId: Number(resetEmployeeId),
              resetType: "month",
              month: resetMonth,
            }
          : {
              action: "reset",
              employeeId: Number(resetEmployeeId),
              resetType: "range",
              startDate: resetStartDate,
              endDate: resetEndDate,
            };

      const response = await fetch("/api/attendance", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to reset attendance.");
      }

      toast.success(result.message);

      await fetchAttendance();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to reset attendance.",
      );
    } finally {
      setResetLoading(false);
    }
  }

  function handleResetAttendance() {
    const employee = employees.find(
      (item) => item.id === Number(resetEmployeeId),
    );

    if (!employee) {
      toast.error("Please select an employee.");
      return;
    }

    if (resetType === "month" && !resetMonth) {
      toast.error("Please select a month.");
      return;
    }

    if (resetType === "range") {
      if (!resetStartDate || !resetEndDate) {
        toast.error("Please select both dates.");
        return;
      }

      if (resetStartDate > resetEndDate) {
        toast.error("Start date cannot be later than end date.");
        return;
      }
    }

    const period =
      resetType === "month"
        ? resetMonth
        : `${resetStartDate} to ${resetEndDate}`;

    toast(
      ({ closeToast }) => (
        <div className="airdesk-delete-confirm">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-rose-500/10 p-3 text-rose-400">
              <RotateCcw size={22} />
            </div>

            <div>
              <h3 className="font-semibold text-white">Reset Attendance?</h3>

              <p className="mt-1 text-sm text-slate-300">
                Delete attendance for {employee.full_name}?
              </p>

              <p className="mt-1 text-xs text-slate-400">Period: {period}</p>
            </div>
          </div>

          <p className="mt-4 text-xs text-rose-400">
            This action permanently deletes the selected attendance records.
          </p>

          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              onClick={closeToast}
              className="rounded-lg border border-white/10 px-4 py-2 text-sm text-slate-300 hover:bg-white/5"
            >
              Cancel
            </button>

            <button
              type="button"
              disabled={resetLoading}
              onClick={() => {
                closeToast();
                void confirmResetAttendance();
              }}
              className="rounded-lg bg-rose-500 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-400 disabled:opacity-50"
            >
              Confirm Reset
            </button>
          </div>
        </div>
      ),
      {
        autoClose: false,
        closeOnClick: false,
        closeButton: false,
        draggable: false,
      },
    );
  }

  const present = attendance.filter((item) => item.status === "PRESENT").length;

  const absent = attendance.filter((item) => item.status === "ABSENT").length;

  const late = attendance.filter((item) => item.status === "LATE").length;

  const leave = attendance.filter((item) => item.status === "LEAVE").length;

  const summary = [
    {
      label: "Present",
      value: present,
      icon: UserCheck,
      color: "text-emerald-400",
      bg: "bg-emerald-500/10",
    },
    {
      label: "Absent",
      value: absent,
      icon: UserX,
      color: "text-rose-400",
      bg: "bg-rose-500/10",
    },
    {
      label: "Late",
      value: late,
      icon: Clock,
      color: "text-amber-400",
      bg: "bg-amber-500/10",
    },
    {
      label: "Leave",
      value: leave,
      icon: CalendarDays,
      color: "text-blue-400",
      bg: "bg-blue-500/10",
    },
  ];

  function statusStyle(status: Attendance["status"]) {
    switch (status) {
      case "PRESENT":
        return "bg-emerald-500/10 text-emerald-400";
      case "ABSENT":
        return "bg-rose-500/10 text-rose-400";
      case "LATE":
        return "bg-amber-500/10 text-amber-400";
      case "LEAVE":
        return "bg-blue-500/10 text-blue-400";
      default:
        return "bg-slate-500/10 text-slate-400";
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Employee Attendance</h1>

          <p className="mt-1 text-sm text-slate-400">
            Monitor daily employee attendance and working hours.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#111d30] px-3 py-2">
            <CalendarDays size={17} className="text-cyan-400" />

            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="bg-transparent text-sm text-white outline-none"
            />
          </div>

          <button
            onClick={() => void fetchAttendance()}
            disabled={loading}
            className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#111d30] px-4 py-2 text-sm text-slate-300 transition hover:bg-white/10 disabled:opacity-50"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>

          <button
            onClick={() => setModalOpen(true)}
            disabled={employees.length === 0}
            className="flex items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2 text-sm font-semibold text-[#061322] transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus size={17} />
            Mark Attendance
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {summary.map((item) => {
          const Icon = item.icon;

          return (
            <div
              key={item.label}
              className="rounded-2xl border border-white/10 bg-[#111d30] p-5"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-400">{item.label}</p>
                  <h2 className="mt-2 text-3xl font-bold text-white">
                    {item.value}
                  </h2>
                </div>

                <div className={`rounded-xl p-3 ${item.bg}`}>
                  <Icon size={22} className={item.color} />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Reset Attendance Section */}
      <div className="rounded-2xl border border-rose-500/20 bg-[#111d30] p-5">
        <div className="mb-5 flex items-center gap-3">
          <div className="rounded-xl bg-rose-500/10 p-3">
            <RotateCcw size={21} className="text-rose-400" />
          </div>

          <div>
            <h2 className="font-semibold text-white">
              Reset Employee Attendance
            </h2>

            <p className="mt-1 text-xs text-slate-400">
              Remove attendance records for an individual employee.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div>
            <label className="mb-2 block text-sm text-slate-400">
              Select Employee
            </label>

            <select
              value={resetEmployeeId}
              onChange={(e) => setResetEmployeeId(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#0b1728] px-3 py-3 text-sm text-white outline-none focus:border-cyan-500"
            >
              <option value="">Choose employee</option>

              {employees.map((employee) => (
                <option key={employee.id} value={employee.id}>
                  {employee.full_name} ({employee.employee_code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-2 block text-sm text-slate-400">
              Reset Type
            </label>

            <select
              value={resetType}
              onChange={(e) =>
                setResetType(e.target.value as "month" | "range")
              }
              className="w-full rounded-xl border border-white/10 bg-[#0b1728] px-3 py-3 text-sm text-white outline-none focus:border-cyan-500"
            >
              <option value="month">Specific Month</option>
              <option value="range">Custom Date Range</option>
            </select>
          </div>

          {resetType === "month" ? (
            <div>
              <label className="mb-2 block text-sm text-slate-400">
                Select Month
              </label>

              <input
                type="month"
                value={resetMonth}
                onChange={(e) => setResetMonth(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#0b1728] px-3 py-3 text-sm text-white outline-none focus:border-cyan-500"
              />
            </div>
          ) : (
            <>
              <div>
                <label className="mb-2 block text-sm text-slate-400">
                  Start Date
                </label>

                <input
                  type="date"
                  value={resetStartDate}
                  onChange={(e) => setResetStartDate(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#0b1728] px-3 py-3 text-sm text-white outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm text-slate-400">
                  End Date
                </label>

                <input
                  type="date"
                  value={resetEndDate}
                  onChange={(e) => setResetEndDate(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#0b1728] px-3 py-3 text-sm text-white outline-none focus:border-cyan-500"
                />
              </div>
            </>
          )}

          <div className="flex items-end">
            <button
              type="button"
              onClick={handleResetAttendance}
              disabled={resetLoading || employees.length === 0}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-500 px-4 py-3 text-sm font-semibold text-white transition hover:bg-rose-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RotateCcw size={17} />
              Reset Attendance
            </button>
          </div>
        </div>

        <p className="mt-4 text-xs text-slate-500">
          Only the selected employee's records within the selected period will
          be deleted. Other employees will not be affected.
        </p>
      </div>

      {/* Daily Attendance */}
      <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#111d30]">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div>
            <h2 className="font-semibold text-white">Daily Attendance</h2>

            <p className="mt-1 text-xs text-slate-400">
              Attendance records for {date}
            </p>
          </div>

          <div className="flex items-center gap-2 text-sm text-slate-400">
            <Users size={17} />
            {attendance.length} Records
          </div>
        </div>

        {error && (
          <div className="m-5 rounded-xl border border-rose-500/20 bg-rose-500/10 p-4 text-sm text-rose-400">
            {error}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1100px] text-left">
            <thead className="bg-white/[0.03] text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-4">Employee</th>
                <th className="px-5 py-4">Department</th>
                <th className="px-5 py-4">Check In</th>
                <th className="px-5 py-4">Check Out</th>
                <th className="px-5 py-4">Overtime</th>
                <th className="px-5 py-4">TO Hours</th>
                <th className="px-5 py-4">Status</th>
                <th className="px-5 py-4">Notes</th>
                <th className="px-5 py-4 text-right">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-white/5">
              {loading ? (
                <tr>
                  <td
                    colSpan={9}
                    className="px-5 py-12 text-center text-slate-400"
                  >
                    Loading attendance...
                  </td>
                </tr>
              ) : attendance.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="px-5 py-12 text-center text-slate-400"
                  >
                    No attendance records found for this date.
                  </td>
                </tr>
              ) : (
                attendance.map((item) => (
                  <tr
                    key={item.id}
                    className="transition hover:bg-white/[0.02]"
                  >
                    <td className="px-5 py-4">
                      <p className="font-medium text-white">
                        {item.employee_name}
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        {item.employee_code}
                      </p>
                    </td>

                    <td className="px-5 py-4 text-sm text-slate-300">
                      {item.department || "--"}
                    </td>

                    <td className="px-5 py-4 text-sm text-slate-300">
                      {formatTime(item.check_in)}
                    </td>

                    <td className="px-5 py-4 text-sm text-slate-300">
                      {formatTime(item.check_out)}
                    </td>

                    <td className="px-5 py-4 text-sm text-slate-300">
                      {item.overtime_start && item.overtime_end ? (
                        <span className="text-cyan-400">
                          {formatTime(item.overtime_start)} –{" "}
                          {formatTime(item.overtime_end)}
                        </span>
                      ) : (
                        "--"
                      )}
                    </td>

                    <td className="px-5 py-4 text-sm font-medium text-cyan-400">
                      {getOvertimeDuration(
                        item.overtime_start,
                        item.overtime_end,
                      )}
                    </td>

                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${statusStyle(item.status)}`}
                      >
                        {item.status}
                      </span>
                    </td>

                    <td className="px-5 py-4 text-sm text-slate-400">
                      {item.notes || "--"}
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => handleEdit(item)}
                          title="Edit attendance"
                          className="inline-flex items-center justify-center rounded-lg border border-cyan-500/20 bg-cyan-500/10 p-2 text-cyan-400 transition hover:bg-cyan-500/20"
                        >
                          <Pencil size={16} />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDelete(item)}
                          disabled={deletingId === item.id}
                          title="Delete attendance"
                          className="inline-flex items-center justify-center rounded-lg border border-rose-500/20 bg-rose-500/10 p-2 text-rose-400 transition hover:bg-rose-500/20 disabled:opacity-50"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <AttendanceModal
        open={modalOpen}
        employees={employees}
        date={date}
        onClose={() => setModalOpen(false)}
        onSuccess={handleAttendanceSuccess}
      />

      <EditAttendanceModal
        open={editModalOpen}
        attendance={selectedAttendance}
        employees={employees}
        onClose={handleCloseEdit}
        onSuccess={handleAttendanceSuccess}
      />
    </div>
  );
}
