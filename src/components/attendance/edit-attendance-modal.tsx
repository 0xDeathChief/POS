"use client";

import { useEffect, useState, type FormEvent } from "react";
import { X, Loader2, Clock } from "lucide-react";
import { toast } from "react-toastify";

type Employee = {
  id: number;
  full_name: string;
  employee_code: string;
  department: string;
};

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

type EditAttendanceModalProps = {
  open: boolean;
  attendance: Attendance | null;
  employees: Employee[];
  onClose: () => void;
  onSuccess: () => void;
};

export default function EditAttendanceModal({
  open,
  attendance,
  employees,
  onClose,
  onSuccess,
}: EditAttendanceModalProps) {
  const [employeeId, setEmployeeId] = useState("");
  const [attendanceDate, setAttendanceDate] = useState("");
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [overtimeStart, setOvertimeStart] = useState("");
  const [overtimeEnd, setOvertimeEnd] = useState("");
  const [status, setStatus] = useState<"PRESENT" | "ABSENT" | "LATE" | "LEAVE">(
    "PRESENT",
  );
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open && attendance) {
      setEmployeeId(String(attendance.employee_id));
      setAttendanceDate(attendance.attendance_date.slice(0, 10));
      setCheckIn(attendance.check_in?.slice(0, 5) || "");
      setCheckOut(attendance.check_out?.slice(0, 5) || "");
      setOvertimeStart(attendance.overtime_start?.slice(0, 5) || "");
      setOvertimeEnd(attendance.overtime_end?.slice(0, 5) || "");
      setStatus(attendance.status);
      setNotes(attendance.notes || "");
    }
  }, [open, attendance]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!attendance) return;

    if (!employeeId || !attendanceDate) {
      toast.error("Please select an employee and attendance date.");
      return;
    }

    if (Boolean(overtimeStart) !== Boolean(overtimeEnd)) {
      toast.error("Please enter both overtime start and end times.");
      return;
    }

    if (overtimeStart && overtimeEnd && overtimeEnd <= overtimeStart) {
      toast.error("Overtime end time must be later than start time.");
      return;
    }

    try {
      setLoading(true);

      const response = await fetch("/api/attendance", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          id: attendance.id,
          employeeId: Number(employeeId),
          attendanceDate,
          checkIn: checkIn || null,
          checkOut: checkOut || null,
          overtimeStart: overtimeStart || null,
          overtimeEnd: overtimeEnd || null,
          status,
          notes,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to update attendance.");
      }

      toast.success("Attendance updated successfully.");
      onSuccess();
      onClose();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update attendance.",
      );
    } finally {
      setLoading(false);
    }
  }

  if (!open || !attendance) return null;

  const inputClass =
    "w-full rounded-xl border border-white/10 bg-[#0b1728] px-4 py-3 text-sm text-white outline-none focus:border-cyan-400";

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-white/10 bg-[#111d30] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-5">
          <div>
            <h2 className="text-lg font-bold text-white">Edit Attendance</h2>
            <p className="mt-1 text-sm text-slate-400">
              Update employee attendance information.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="rounded-lg p-2 text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-6">
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-300">
              Employee
            </label>
            <select
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              required
              className={inputClass}
            >
              <option value="">Select employee</option>
              {employees.map((employee) => (
                <option key={employee.id} value={employee.id}>
                  {employee.full_name} ({employee.employee_code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-slate-300">
              Attendance Date
            </label>
            <input
              type="date"
              value={attendanceDate}
              onChange={(e) => setAttendanceDate(e.target.value)}
              required
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-300">
                Check In
              </label>
              <input
                type="time"
                value={checkIn}
                onChange={(e) => setCheckIn(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-300">
                Check Out
              </label>
              <input
                type="time"
                value={checkOut}
                onChange={(e) => setCheckOut(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-slate-300">
              Attendance Status
            </label>
            <select
              value={status}
              onChange={(e) =>
                setStatus(
                  e.target.value as "PRESENT" | "ABSENT" | "LATE" | "LEAVE",
                )
              }
              className={inputClass}
            >
              <option value="PRESENT">Present</option>
              <option value="ABSENT">Absent</option>
              <option value="LATE">Late</option>
              <option value="LEAVE">Leave</option>
            </select>
          </div>

          <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/[0.04] p-4">
            <div className="mb-3 flex items-center gap-2">
              <Clock size={17} className="text-cyan-400" />
              <h3 className="text-sm font-semibold text-white">
                Overtime (Optional)
              </h3>
            </div>

            <p className="mb-4 text-xs text-slate-400">
              Enter overtime manually. Normal working hours are not
              automatically counted as overtime.
            </p>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm text-slate-300">
                  Overtime Start
                </label>
                <input
                  type="time"
                  value={overtimeStart}
                  onChange={(e) => setOvertimeStart(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="mb-2 block text-sm text-slate-300">
                  Overtime End
                </label>
                <input
                  type="time"
                  value={overtimeEnd}
                  onChange={(e) => setOvertimeEnd(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            <p className="mt-3 text-xs text-slate-500">
              Leave both fields empty if the employee did not work overtime.
            </p>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-slate-300">
              Notes
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              placeholder="Add attendance notes..."
              className={`${inputClass} resize-none`}
            />
          </div>

          <div className="flex justify-end gap-3 border-t border-white/10 pt-5">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="rounded-xl border border-white/10 px-5 py-2.5 text-sm font-medium text-slate-300 transition hover:bg-white/5"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-2 rounded-xl bg-cyan-500 px-5 py-2.5 text-sm font-semibold text-[#061322] transition hover:bg-cyan-400 disabled:opacity-50"
            >
              {loading && <Loader2 size={16} className="animate-spin" />}
              {loading ? "Updating..." : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
