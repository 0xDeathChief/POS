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
            <div className="attendance-delete-heading">
              <div className="attendance-delete-icon">
                <Trash2 size={22} />
              </div>

              <div>
                <h3>Delete Attendance?</h3>
                <p>Delete attendance record for {item.employee_name}?</p>
              </div>
            </div>

            <div className="attendance-confirm-actions">
              <button
                type="button"
                onClick={closeToast}
                className="attendance-cancel-button"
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
                className="attendance-delete-button"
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
          <div className="attendance-delete-heading">
            <div className="attendance-delete-icon">
              <RotateCcw size={22} />
            </div>

            <div>
              <h3>Reset Attendance?</h3>
              <p>Delete attendance for {employee.full_name}?</p>
              <p className="attendance-reset-period">Period: {period}</p>
            </div>
          </div>

          <p className="attendance-reset-warning">
            This action permanently deletes the selected attendance records.
          </p>

          <div className="attendance-confirm-actions">
            <button
              type="button"
              onClick={closeToast}
              className="attendance-cancel-button"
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
              className="attendance-delete-button"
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
      color: "green",
    },
    {
      label: "Absent",
      value: absent,
      icon: UserX,
      color: "red",
    },
    {
      label: "Late",
      value: late,
      icon: Clock,
      color: "amber",
    },
    {
      label: "Leave",
      value: leave,
      icon: CalendarDays,
      color: "blue",
    },
  ];

  function statusStyle(status: Attendance["status"]) {
    switch (status) {
      case "PRESENT":
        return "present";
      case "ABSENT":
        return "absent";
      case "LATE":
        return "late";
      case "LEAVE":
        return "leave";
      default:
        return "";
    }
  }

  return (
    <main className="attendance-page">
      <div className="attendance-page-header">
        <div>
          <span className="section-kicker">
            <span className="section-kicker-dot" />
            Workforce management
          </span>

          <h1 className="attendance-title">Employee Attendance</h1>

          <p className="attendance-description">
            Monitor daily employee attendance and working hours.
          </p>
        </div>

        <div className="attendance-header-actions">
          <label className="attendance-date-picker">
            <CalendarDays size={17} />
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>

          <button
            type="button"
            onClick={() => void fetchAttendance()}
            disabled={loading}
            className="btn-secondary attendance-refresh"
          >
            <RefreshCw
              size={16}
              className={loading ? "attendance-spinning" : ""}
            />
            Refresh
          </button>

          <button
            type="button"
            onClick={() => setModalOpen(true)}
            disabled={employees.length === 0}
            className="btn-primary attendance-add-button"
          >
            <Plus size={17} />
            Mark Attendance
          </button>
        </div>
      </div>

      <section className="attendance-summary-grid">
        {summary.map((item) => {
          const Icon = item.icon;

          return (
            <article
              key={item.label}
              className={`metric-card metric-${item.color} attendance-metric`}
            >
              <div className="metric-top">
                <span>{item.label}</span>
                <span className="metric-icon">
                  <Icon size={21} />
                </span>
              </div>

              <strong>{item.value}</strong>
              <small>Attendance records</small>
            </article>
          );
        })}
      </section>

      <section className="attendance-reset-panel glass-panel">
        <div className="attendance-section-heading">
          <div className="attendance-section-icon reset">
            <RotateCcw size={21} />
          </div>

          <div>
            <h2>Reset Employee Attendance</h2>
            <p>Remove attendance records for an individual employee.</p>
          </div>
        </div>

        <div className="attendance-reset-grid">
          <div className="attendance-field">
            <label htmlFor="reset-employee">Select Employee</label>

            <select
              id="reset-employee"
              value={resetEmployeeId}
              onChange={(e) => setResetEmployeeId(e.target.value)}
            >
              <option value="">Choose employee</option>

              {employees.map((employee) => (
                <option key={employee.id} value={employee.id}>
                  {employee.full_name} ({employee.employee_code})
                </option>
              ))}
            </select>
          </div>

          <div className="attendance-field">
            <label htmlFor="reset-type">Reset Type</label>

            <select
              id="reset-type"
              value={resetType}
              onChange={(e) =>
                setResetType(e.target.value as "month" | "range")
              }
            >
              <option value="month">Specific Month</option>
              <option value="range">Custom Date Range</option>
            </select>
          </div>

          {resetType === "month" ? (
            <div className="attendance-field">
              <label htmlFor="reset-month">Select Month</label>

              <input
                id="reset-month"
                type="month"
                value={resetMonth}
                onChange={(e) => setResetMonth(e.target.value)}
              />
            </div>
          ) : (
            <>
              <div className="attendance-field">
                <label htmlFor="reset-start">Start Date</label>

                <input
                  id="reset-start"
                  type="date"
                  value={resetStartDate}
                  onChange={(e) => setResetStartDate(e.target.value)}
                />
              </div>

              <div className="attendance-field">
                <label htmlFor="reset-end">End Date</label>

                <input
                  id="reset-end"
                  type="date"
                  value={resetEndDate}
                  onChange={(e) => setResetEndDate(e.target.value)}
                />
              </div>
            </>
          )}

          <div className="attendance-reset-action">
            <button
              type="button"
              onClick={handleResetAttendance}
              disabled={resetLoading || employees.length === 0}
            >
              <RotateCcw size={17} />
              Reset Attendance
            </button>
          </div>
        </div>

        <p className="attendance-reset-note">
          Only the selected employee&apos;s records within the selected period
          will be deleted. Other employees will not be affected.
        </p>
      </section>

      <section className="attendance-table-panel glass-panel">
        <div className="attendance-table-heading">
          <div>
            <h2>Daily Attendance</h2>
            <p>Attendance records for {date}</p>
          </div>

          <span className="attendance-record-count">
            <Users size={16} />
            {attendance.length} Records
          </span>
        </div>

        {error && <div className="attendance-error">{error}</div>}

        <div className="table-scroll attendance-table-scroll">
          <table className="data-table attendance-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Department</th>
                <th>Check In</th>
                <th>Check Out</th>
                <th>Overtime</th>
                <th>OT Hours</th>
                <th>Status</th>
                <th>Notes</th>
                <th className="attendance-actions-heading">Actions</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={9}>
                    <div className="attendance-empty">
                      Loading attendance...
                    </div>
                  </td>
                </tr>
              ) : attendance.length === 0 ? (
                <tr>
                  <td colSpan={9}>
                    <div className="attendance-empty">
                      <div className="attendance-empty-icon">
                        <CalendarDays size={25} />
                      </div>
                      <strong>No attendance records</strong>
                      <span>No attendance records found for this date.</span>
                    </div>
                  </td>
                </tr>
              ) : (
                attendance.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div className="attendance-employee-cell">
                        <span className="attendance-employee-avatar">
                          {item.employee_name.charAt(0).toUpperCase()}
                        </span>

                        <div>
                          <strong>{item.employee_name}</strong>
                          <small>{item.employee_code}</small>
                        </div>
                      </div>
                    </td>

                    <td>{item.department || "--"}</td>
                    <td>{formatTime(item.check_in)}</td>
                    <td>{formatTime(item.check_out)}</td>

                    <td>
                      {item.overtime_start && item.overtime_end ? (
                        <span className="attendance-overtime">
                          {formatTime(item.overtime_start)} –{" "}
                          {formatTime(item.overtime_end)}
                        </span>
                      ) : (
                        "--"
                      )}
                    </td>

                    <td>
                      <span className="attendance-overtime-hours">
                        {getOvertimeDuration(
                          item.overtime_start,
                          item.overtime_end,
                        )}
                      </span>
                    </td>

                    <td>
                      <span
                        className={`attendance-status ${statusStyle(item.status)}`}
                      >
                        {item.status}
                      </span>
                    </td>

                    <td className="attendance-notes">{item.notes || "--"}</td>

                    <td>
                      <div className="attendance-row-actions">
                        <button
                          type="button"
                          onClick={() => handleEdit(item)}
                          title="Edit attendance"
                          aria-label={`Edit attendance for ${item.employee_name}`}
                          className="attendance-icon-button edit"
                        >
                          <Pencil size={16} />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDelete(item)}
                          disabled={deletingId === item.id}
                          title="Delete attendance"
                          aria-label={`Delete attendance for ${item.employee_name}`}
                          className="attendance-icon-button delete"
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
      </section>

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
    </main>
  );
}
