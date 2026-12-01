
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Users,
  Plus,
  Search,
  RefreshCw,
  Pencil,
  Trash2,
  Eye,
  X,
  Loader2,
} from "lucide-react";
import { toast } from "react-toastify";
import AddEmployeeModal from "@/components/employees/add-employee-modal";
import EditEmployeeModal from "@/components/employees/edit-employee-modal";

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
};

export default function EmployeesPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] =
    useState<Employee | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const fetchEmployees = useCallback(async () => {
    try {
      setLoading(true);

      const response = await fetch("/api/employees", {
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to load employees.");
      }

      setEmployees(data.employees || []);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to load employees."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEmployees();
  }, [fetchEmployees]);

  const filteredEmployees = employees.filter((employee) => {
    const searchText = search.toLowerCase();

    return (
      employee.full_name.toLowerCase().includes(searchText) ||
      employee.employee_code.toLowerCase().includes(searchText) ||
      employee.phone.toLowerCase().includes(searchText) ||
      employee.department.toLowerCase().includes(searchText) ||
      employee.designation.toLowerCase().includes(searchText)
    );
  });

  const handleEdit = (employee: Employee) => {
    setSelectedEmployee(employee);
    setEditOpen(true);
  };

  const handleDelete = (employee: Employee) => {
    toast(
      ({ closeToast }) => (
        <div className="airdesk-delete-toast">
          <div>
            <p className="font-semibold text-white">
              Permanently delete employee?
            </p>
            <p className="mt-1 text-sm text-slate-300">
              {employee.full_name} and their attendance records will be
              permanently deleted. This cannot be undone.
            </p>
          </div>

          <div className="airdesk-delete-confirm">
            <button
              type="button"
              onClick={closeToast}
              className="rounded-lg border border-slate-600 px-3 py-2 text-sm text-slate-200"
            >
              Cancel
            </button>

            <button
              type="button"
              disabled={deletingId === employee.id}
              onClick={() => {
                closeToast();
                confirmDelete(employee);
              }}
              className="rounded-lg bg-red-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              Delete permanently
            </button>
          </div>
        </div>
      ),
      {
        autoClose: false,
        closeOnClick: false,
        draggable: false,
        className: "airdesk-delete-toast",
      }
    );
  };

  const confirmDelete = async (employee: Employee) => {
    try {
      setDeletingId(employee.id);

      const response = await fetch(`/api/employees/${employee.id}`, {
        method: "DELETE",
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to delete employee.");
      }

      setEmployees((current) =>
        current.filter((item) => item.id !== employee.id)
      );

      toast.success("Employee permanently deleted.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to delete employee."
      );
    } finally {
      setDeletingId(null);
    }
  };

  const activeCount = employees.filter(
    (employee) => employee.status === "ACTIVE"
  ).length;

  const inactiveCount = employees.length - activeCount;

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-white">Employees</h1>
          <p className="mt-1 text-sm text-slate-400">
            Manage your company employees and their information.
          </p>
        </div>

        <button
          onClick={() => setAddOpen(true)}
          className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 font-medium text-white transition hover:bg-blue-500"
        >
          <Plus size={18} />
          Add Employee
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-[#121B2B] p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-400">Total Employees</p>
            <Users className="text-blue-400" />
          </div>
          <p className="mt-3 text-3xl font-bold text-white">
            {employees.length}
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#121B2B] p-5">
          <p className="text-sm text-slate-400">Active Employees</p>
          <p className="mt-3 text-3xl font-bold text-emerald-400">
            {activeCount}
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#121B2B] p-5">
          <p className="text-sm text-slate-400">Inactive Employees</p>
          <p className="mt-3 text-3xl font-bold text-amber-400">
            {inactiveCount}
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-white/10 bg-[#121B2B]">
        <div className="flex flex-col gap-3 border-b border-white/10 p-4 sm:flex-row">
          <div className="relative flex-1">
            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
            />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search employees..."
              className="w-full rounded-xl border border-white/10 bg-[#0B1220] py-3 pl-10 pr-4 text-sm text-white outline-none placeholder:text-slate-500 focus:border-blue-500"
            />
          </div>

          <button
            onClick={fetchEmployees}
            disabled={loading}
            className="flex items-center justify-center gap-2 rounded-xl border border-white/10 px-4 py-3 text-sm text-slate-300 hover:bg-white/5"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead className="bg-white/[0.03] text-xs uppercase text-slate-400">
              <tr>
                <th className="px-5 py-4">Employee</th>
                <th className="px-5 py-4">Department</th>
                <th className="px-5 py-4">Designation</th>
                <th className="px-5 py-4">Phone</th>
                <th className="px-5 py-4">Status</th>
                <th className="px-5 py-4 text-right">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-white/5">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    <Loader2 className="mx-auto mb-2 animate-spin" />
                    Loading employees...
                  </td>
                </tr>
              ) : filteredEmployees.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    No employees found.
                  </td>
                </tr>
              ) : (
                filteredEmployees.map((employee) => (
                  <tr
                    key={employee.id}
                    className="transition hover:bg-white/[0.02]"
                  >
                    <td className="px-5 py-4">
                      <p className="font-semibold text-white">
                        {employee.full_name}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {employee.employee_code}
                      </p>
                    </td>

                    <td className="px-5 py-4 text-slate-300">
                      {employee.department}
                    </td>

                    <td className="px-5 py-4 text-slate-300">
                      {employee.designation}
                    </td>

                    <td className="px-5 py-4 text-slate-300">
                      {employee.phone}
                    </td>

                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          employee.status === "ACTIVE"
                            ? "bg-emerald-500/10 text-emerald-400"
                            : "bg-amber-500/10 text-amber-400"
                        }`}
                      >
                        {employee.status}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-2">
                        <Link
                          href={`/employees/${employee.id}`}
                          title="View details"
                          className="rounded-lg border border-white/10 p-2 text-slate-300 hover:bg-white/10"
                        >
                          <Eye size={16} />
                        </Link>

                        <button
                          onClick={() => handleEdit(employee)}
                          title="Edit employee"
                          className="rounded-lg border border-white/10 p-2 text-blue-400 hover:bg-blue-500/10"
                        >
                          <Pencil size={16} />
                        </button>

                        <button
                          onClick={() => handleDelete(employee)}
                          disabled={deletingId === employee.id}
                          title="Delete permanently"
                          className="rounded-lg border border-white/10 p-2 text-red-400 hover:bg-red-500/10 disabled:opacity-50"
                        >
                          {deletingId === employee.id ? (
                            <Loader2 size={16} className="animate-spin" />
                          ) : (
                            <Trash2 size={16} />
                          )}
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

      <AddEmployeeModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onSuccess={() => {
          setAddOpen(false);
          fetchEmployees();
        }}
      />

      {selectedEmployee && (
        <EditEmployeeModal
          open={editOpen}
          employee={selectedEmployee}
          onClose={() => {
            setEditOpen(false);
            setSelectedEmployee(null);
          }}
          onSuccess={() => {
            setEditOpen(false);
            setSelectedEmployee(null);
            fetchEmployees();
          }}
        />
      )}
    </div>
  );
}
