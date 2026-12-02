"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Users,
  Plus,
  Search,
  RefreshCw,
  Pencil,
  Trash2,
  Eye,
  UserRound,
  UserCheck,
  UserX,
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
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(
    null,
  );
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
        error instanceof Error ? error.message : "Failed to load employees.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEmployees();
  }, [fetchEmployees]);

  const filteredEmployees = useMemo(() => {
    const searchText = search.toLowerCase().trim();

    if (!searchText) return employees;

    return employees.filter((employee) =>
      [
        employee.full_name,
        employee.employee_code,
        employee.phone,
        employee.department,
        employee.designation,
      ]
        .join(" ")
        .toLowerCase()
        .includes(searchText),
    );
  }, [employees, search]);

  const handleEdit = (employee: Employee) => {
    setSelectedEmployee(employee);
    setEditOpen(true);
  };

  const handleDelete = (employee: Employee) => {
    toast(
      ({ closeToast }) => (
        <div className="employee-delete-toast">
          <div>
            <p className="employee-delete-title">
              Permanently delete employee?
            </p>

            <p className="employee-delete-description">
              {employee.full_name} and their attendance records will be
              permanently deleted. This cannot be undone.
            </p>
          </div>

          <div className="employee-delete-actions">
            <button
              type="button"
              onClick={closeToast}
              className="employee-delete-cancel"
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
              className="employee-delete-submit"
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
      },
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
        current.filter((item) => item.id !== employee.id),
      );

      toast.success("Employee permanently deleted.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to delete employee.",
      );
    } finally {
      setDeletingId(null);
    }
  };

  const activeCount = employees.filter(
    (employee) => employee.status === "ACTIVE",
  ).length;

  const inactiveCount = employees.length - activeCount;

  const summaryCards = [
    {
      label: "Total Employees",
      value: employees.length.toLocaleString("en-BD"),
      description: "Registered employees",
      icon: Users,
      color: "blue",
    },
    {
      label: "Active Employees",
      value: activeCount.toLocaleString("en-BD"),
      description: "Currently active staff",
      icon: UserCheck,
      color: "cyan",
    },
    {
      label: "Inactive Employees",
      value: inactiveCount.toLocaleString("en-BD"),
      description: "Inactive staff members",
      icon: UserX,
      color: "amber",
    },
  ] as const;

  return (
    <main className="employees-page">
      {/* Page heading */}
      <div className="employees-page-header">
        <div>
          <div className="section-kicker">
            <span className="section-kicker-dot" />
            Workforce management
          </div>

          <h1 className="employees-title">Employees</h1>

          <p className="employees-description">
            Manage your company employees and their information.
          </p>
        </div>

        <div className="employees-header-actions">
          <button
            type="button"
            onClick={fetchEmployees}
            disabled={loading}
            className="btn-secondary employees-refresh"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>

          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="btn-primary"
          >
            <Plus size={17} />
            Add Employee
          </button>
        </div>
      </div>

      {/* Summary cards */}
      <div className="employees-metrics">
        {summaryCards.map((card) => {
          const Icon = card.icon;

          return (
            <article
              key={card.label}
              className={`metric-card metric-${card.color} employees-metric`}
            >
              <div className="metric-top">
                <span>{card.label}</span>
                <span className="metric-icon">
                  <Icon size={21} />
                </span>
              </div>

              <strong>{card.value}</strong>

              <div className="employees-metric-description">
                <UserRound size={14} />
                <small>{card.description}</small>
              </div>
            </article>
          );
        })}
      </div>

      {/* Employee records */}
      <section className="employees-panel glass-panel">
        <div className="employees-panel-header">
          <div>
            <h2>Employee records</h2>
            <p>View and manage your registered employees.</p>
          </div>

          <span className="employees-record-count">
            <Users size={15} />
            {employees.length.toLocaleString("en-BD")} records
          </span>
        </div>

        {/* Search and refresh */}
        <div className="employees-toolbar">
          <div className="employees-search">
            <Search size={17} />

            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name, employee ID, phone, department..."
            />
          </div>

          <span className="employees-result-count">
            {filteredEmployees.length.toLocaleString("en-BD")} results
          </span>
        </div>

        {/* Employee table */}
        <div className="employees-table-wrapper">
          {loading ? (
            <div className="employees-empty">
              <Loader2 size={25} className="animate-spin" />
              <p>Loading employees...</p>
            </div>
          ) : filteredEmployees.length === 0 ? (
            <div className="employees-empty">
              <div className="employees-empty-icon">
                <Users size={26} />
              </div>

              <h3>{search ? "No matching employees" : "No employees yet"}</h3>

              <p>
                {search
                  ? "Try another search term."
                  : "Add your first employee to get started."}
              </p>

              {search ? (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="employees-text-button"
                >
                  Clear search
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setAddOpen(true)}
                  className="btn-primary"
                >
                  <Plus size={16} />
                  Add Employee
                </button>
              )}
            </div>
          ) : (
            <table className="data-table employees-table">
              <thead>
                <tr>
                  <th>EMPLOYEE</th>
                  <th>DEPARTMENT</th>
                  <th>DESIGNATION</th>
                  <th>PHONE</th>
                  <th>STATUS</th>
                  <th className="employees-actions-heading">ACTIONS</th>
                </tr>
              </thead>

              <tbody>
                {filteredEmployees.map((employee) => (
                  <tr key={employee.id}>
                    <td>
                      <div className="employees-name-cell">
                        <div className="employees-avatar">
                          <UserRound size={18} />
                        </div>

                        <div>
                          <p className="employees-name">{employee.full_name}</p>
                          <span className="employees-code">
                            {employee.employee_code}
                          </span>
                        </div>
                      </div>
                    </td>

                    <td>
                      <span className="employees-table-text">
                        {employee.department}
                      </span>
                    </td>

                    <td>
                      <span className="employees-table-text">
                        {employee.designation}
                      </span>
                    </td>

                    <td>
                      <span className="employees-table-text">
                        {employee.phone}
                      </span>
                    </td>

                    <td>
                      <span
                        className={`employees-status ${
                          employee.status === "ACTIVE" ? "active" : "inactive"
                        }`}
                      >
                        <span />
                        {employee.status}
                      </span>
                    </td>

                    <td>
                      <div className="employees-row-actions">
                        <Link
                          href={`/employees/${employee.id}`}
                          title="View details"
                          aria-label={`View ${employee.full_name}`}
                          className="employees-icon-button view"
                        >
                          <Eye size={16} />
                        </Link>

                        <button
                          type="button"
                          onClick={() => handleEdit(employee)}
                          title="Edit employee"
                          aria-label={`Edit ${employee.full_name}`}
                          className="employees-icon-button edit"
                        >
                          <Pencil size={16} />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDelete(employee)}
                          disabled={deletingId === employee.id}
                          title="Delete permanently"
                          aria-label={`Delete ${employee.full_name}`}
                          className="employees-icon-button delete"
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
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Table footer */}
        <div className="employees-panel-footer">
          <p>
            Showing <strong>{filteredEmployees.length}</strong> of{" "}
            <strong>{employees.length}</strong> employees
          </p>

          <span>Marvellous Engineers · Employee Management</span>
        </div>
      </section>

      {/* Add employee modal */}
      <AddEmployeeModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onSuccess={() => {
          setAddOpen(false);
          fetchEmployees();
        }}
      />

      {/* Edit employee modal */}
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
    </main>
  );
}
