"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import {
  Wallet,
  HandCoins,
  CircleDollarSign,
  TrendingUp,
  Users,
  Search,
  CalendarDays,
  Plus,
  Printer,
  X,
  FileText,
  Banknote,
  Loader2,
  ArrowUpRight,
  ArrowDownRight,
  RefreshCw,
  Trash2,
  Eye,
} from "lucide-react";
import { toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

type SalaryEmployee = {
  id: number;
  employee_code: string;
  full_name: string;
  department: string;
  designation: string;
  monthly_salary: number;
  daily_salary: number;
  days_in_month: number;
  eligible_days: number;
  absent_days: number;
  calculated_daily_rate: number;
  absent_deduction: number;
  base_earned_salary: number;
  overtime_hours: number;
  overtime_hourly_rate: number;
  overtime_pay: number;
  bonus_amount: number;
  earned_salary: number;
  salary_paid: number;
  advance_paid: number;
  remaining_salary: number;
};

type SalaryBreakdown = {
  month: string;
  days_in_month: number;
  monthly_salary: number;
  daily_salary: number;
  eligible_days: number;
  absent_days: number;
  calculated_daily_rate: number;
  absent_deduction: number;
  base_earned_salary: number;
  overtime_hours: number;
  overtime_hourly_rate: number;
  overtime_pay: number;
  bonus_amount: number;
  earned_salary: number;
  salary_paid: number;
  advance_paid: number;
  remaining_salary: number;
};

type Transaction = {
  id: number;
  transaction_type: "SALARY" | "ADVANCE";
  amount: number;
  payment_date: string;
  payment_method: string;
  salary_month: string;
  notes: string | null;
};

type BonusRecord = {
  id: number;
  bonus_month: string;
  bonus_amount: number;
  notes: string | null;
  created_at: string;
};

type StatementData = {
  employee: {
    id: number;
    employee_code: string;
    full_name: string;
    department: string;
    designation: string;
    monthly_salary: string;
    daily_salary: string;
    overtime_hourly_rate?: string;
  };
  salaryBreakdown?: SalaryBreakdown;
  summary: {
    salary_paid: number;
    advance_paid: number;
    total_transactions: number;
  };
  transactions: Transaction[];
};

type PaymentType = "SALARY" | "ADVANCE";

function getToday() {
  return new Date().toLocaleDateString("en-CA", {
    timeZone: "Asia/Dhaka",
  });
}

function getCurrentMonth() {
  return getToday().slice(0, 7);
}

function formatMoney(value: number | string) {
  return `৳${Number(value || 0).toLocaleString("en-BD", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(value: string) {
  if (!value) return "-";

  const date = new Date(`${value.slice(0, 10)}T00:00:00`);

  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatHours(value: number) {
  return `${Number(value || 0).toFixed(2)} hrs`;
}

export default function EmployeeSalaryPage() {
  const [employees, setEmployees] = useState<SalaryEmployee[]>([]);
  const [reportEmployees, setReportEmployees] = useState<SalaryEmployee[]>([]);

  const [totals, setTotals] = useState({
    earned_salary: 0,
    bonus_amount: 0,
    salary_paid: 0,
    advance_paid: 0,
    remaining_salary: 0,
  });

  const [month, setMonth] = useState(getCurrentMonth());
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Payment modal
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [paymentType, setPaymentType] = useState<PaymentType>("SALARY");

  const [form, setForm] = useState({
    employeeId: "",
    amount: "",
    paymentDate: getToday(),
    paymentMethod: "CASH",
    notes: "",
  });

  // Bonus modal
  const [bonusOpen, setBonusOpen] = useState(false);
  const [bonusSaving, setBonusSaving] = useState(false);
  const [bonusForm, setBonusForm] = useState({
    employeeId: "",
    amount: "",
    bonusMonth: getCurrentMonth(),
    notes: "",
  });

  // Bonus history is displayed in the statement modal
  const [bonusHistory, setBonusHistory] = useState<BonusRecord[]>([]);
  const [bonusLoading, setBonusLoading] = useState(false);
  const [deletingBonusId, setDeletingBonusId] = useState<number | null>(null);

  // Statement modal
  const [statementOpen, setStatementOpen] = useState(false);
  const [statement, setStatement] = useState<StatementData | null>(null);
  const [statementLoading, setStatementLoading] = useState(false);
  const [statementMonth, setStatementMonth] = useState("");

  const [deletingTransactionId, setDeletingTransactionId] = useState<
    number | null
  >(null);

  const [deletingEmployeeId, setDeletingEmployeeId] = useState<number | null>(
    null,
  );

  // Print preview
  const [printPreviewOpen, setPrintPreviewOpen] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewBreakdown, setPreviewBreakdown] =
    useState<SalaryBreakdown | null>(null);

  // Load salary report
  const fetchEmployees = useCallback(async () => {
    setLoading(true);

    try {
      const response = await fetch(`/api/employee-salary?month=${month}`, {
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to load salary report.");
      }

      setEmployees(data.employees || []);
      setReportEmployees(data.reportEmployees ?? data.employees ?? []);

      setTotals({
        earned_salary: Number(data.totals?.earned_salary || 0),
        bonus_amount: Number(data.totals?.bonus_amount || 0),
        salary_paid: Number(data.totals?.salary_paid || 0),
        advance_paid: Number(data.totals?.advance_paid || 0),
        remaining_salary: Number(data.totals?.remaining_salary || 0),
      });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Something went wrong.",
      );
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    fetchEmployees();
  }, [fetchEmployees]);

  const filteredEmployees = reportEmployees.filter((employee) => {
    const value = search.toLowerCase();

    return (
      employee.full_name.toLowerCase().includes(value) ||
      employee.employee_code.toLowerCase().includes(value) ||
      employee.department.toLowerCase().includes(value)
    );
  });

  const selectedEmployee = employees.find(
    (employee) => String(employee.id) === form.employeeId,
  );

  const paymentLimit = selectedEmployee
    ? Math.max(0, Number(selectedEmployee.remaining_salary || 0))
    : 0;

  const breakdown = statement?.salaryBreakdown;
  const printData = previewBreakdown;

  const previewSalaryPaid = Number(
    printData?.salary_paid ?? statement?.summary.salary_paid ?? 0,
  );

  const previewAdvancePaid = Number(
    printData?.advance_paid ?? statement?.summary.advance_paid ?? 0,
  );

  const previewEarnedSalary = Number(printData?.earned_salary || 0);

  const previewRemaining = Number(
    printData?.remaining_salary ??
      previewEarnedSalary - previewSalaryPaid - previewAdvancePaid,
  );

  // Open payment modal
  function openPayment(type: PaymentType, employee?: SalaryEmployee) {
    setPaymentType(type);

    setForm({
      employeeId: employee ? String(employee.id) : "",
      amount: "",
      paymentDate: getToday(),
      paymentMethod: "CASH",
      notes: "",
    });

    setPaymentOpen(true);
  }

  // Refresh employee salary statement
  async function refreshStatement(employeeId: number, selectedMonth: string) {
    const response = await fetch(
      `/api/employee-salary/${employeeId}?month=${selectedMonth}`,
      { cache: "no-store" },
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Failed to refresh statement.");
    }

    setStatement(data);
  }

  // Load bonus history for an employee
  async function loadBonusHistory(employeeId: number) {
    const response = await fetch(`/api/employees/${employeeId}/details`, {
      cache: "no-store",
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Failed to load bonus history.");
    }

    setBonusHistory(data.bonuses || []);
  }

  // Submit salary or advance payment
  async function submitPayment(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const amount = Number(form.amount);

    if (!form.employeeId) {
      toast.error("Please select an employee.");
      return;
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error("Enter a valid payment amount.");
      return;
    }

    if (!form.paymentDate) {
      toast.error("Please select a payment date.");
      return;
    }

    setSaving(true);

    try {
      const response = await fetch("/api/employee-salary", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          employeeId: Number(form.employeeId),
          transactionType: paymentType,
          amount,
          paymentDate: form.paymentDate,
          paymentMethod: form.paymentMethod,
          salaryMonth: month,
          notes: form.notes,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Payment failed.");
      }

      toast.success(data.message || "Payment recorded successfully.");
      setPaymentOpen(false);

      await fetchEmployees();

      if (
        statementOpen &&
        statement &&
        statement.employee.id === Number(form.employeeId)
      ) {
        await refreshStatement(statement.employee.id, statementMonth);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Payment failed.");
    } finally {
      setSaving(false);
    }
  }

  // Open the bonus manager. Employee can be selected here or passed in
  // when opening it from an employee card.
  async function openBonus(employee?: SalaryEmployee) {
    setBonusForm({
      employeeId: employee ? String(employee.id) : "",
      amount: "",
      bonusMonth: month,
      notes: "",
    });

    setBonusHistory([]);
    setBonusOpen(true);

    if (!employee) {
      setBonusLoading(false);
      return;
    }

    setBonusLoading(true);

    try {
      await loadBonusHistory(employee.id);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to load bonus history.",
      );
    } finally {
      setBonusLoading(false);
    }
  }

  // Change employee in the bonus manager and load their bonus history.
  async function changeBonusEmployee(employeeId: string) {
    setBonusForm((previous) => ({
      ...previous,
      employeeId,
      amount: "",
      notes: "",
    }));
    setBonusHistory([]);

    if (!employeeId) {
      setBonusLoading(false);
      return;
    }

    setBonusLoading(true);

    try {
      await loadBonusHistory(Number(employeeId));
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to load bonus history.",
      );
    } finally {
      setBonusLoading(false);
    }
  }

  // Submit bonus
  async function submitBonus(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const employeeId = Number(bonusForm.employeeId);
    const bonusAmount = Number(bonusForm.amount);

    if (!employeeId) {
      toast.error("Please select an employee.");
      return;
    }

    if (!bonusForm.bonusMonth) {
      toast.error("Please select a bonus month.");
      return;
    }

    if (!Number.isFinite(bonusAmount) || bonusAmount <= 0) {
      toast.error("Enter a valid bonus amount.");
      return;
    }

    setBonusSaving(true);

    try {
      const response = await fetch(`/api/employees/${employeeId}/details`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          bonusMonth: bonusForm.bonusMonth,
          bonusAmount,
          notes: bonusForm.notes,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to add bonus.");
      }

      toast.success(data.message || "Bonus added successfully.");

      // Refresh bonus history and salary report
      await loadBonusHistory(employeeId);
      await fetchEmployees();

      // Refresh statement if it is open for this employee
      if (statementOpen && statement?.employee.id === employeeId) {
        await refreshStatement(employeeId, statementMonth);
      }

      // Clear the amount and notes, but keep the modal open
      setBonusForm((previous) => ({
        ...previous,
        amount: "",
        notes: "",
      }));
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to add bonus.",
      );
    } finally {
      setBonusSaving(false);
    }
  }

  // Delete one bonus record

  async function performDeleteBonus(bonus: BonusRecord, employeeId: number) {
    setDeletingBonusId(bonus.id);

    try {
      const response = await fetch(
        `/api/employees/${employeeId}/details?bonusId=${bonus.id}`,
        { method: "DELETE" },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to delete bonus.");
      }

      toast.success("Bonus deleted successfully!");

      await loadBonusHistory(employeeId);
      await fetchEmployees();

      if (statementOpen && statement?.employee.id === employeeId) {
        await refreshStatement(employeeId, statementMonth);
      }
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to delete bonus.",
      );
    } finally {
      setDeletingBonusId(null);
    }
  }

  function deleteBonus(bonus: BonusRecord) {
    const employeeId = Number(bonusForm.employeeId || statement?.employee.id);

    if (!employeeId) return;

    toast(
      ({ closeToast }) => (
        <div className="w-full space-y-3 text-white">
          <div>
            <h3 className="text-sm font-bold text-white">
              Confirm Delete Bonus
            </h3>
            <p className="mt-1 text-xs leading-5 text-slate-400">
              Are you sure you want to delete this bonus?
            </p>
          </div>

          <div className="rounded-lg border border-white/10 bg-[#111827] p-3">
            <p className="text-sm font-bold text-amber-400">
              {formatMoney(bonus.bonus_amount)}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Bonus Month: {bonus.bonus_month}
            </p>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={closeToast}
              className="rounded-lg border border-white/10 bg-slate-700 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-600"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={() => {
                closeToast();
                void performDeleteBonus(bonus, employeeId);
              }}
              className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-500"
            >
              Delete Bonus
            </button>
          </div>
        </div>
      ),
      {
        position: "top-right",
        autoClose: false,
        closeOnClick: false,
        closeButton: false,
        draggable: false,
        className:
          "!bg-[#111827] !border !border-white/10 !rounded-xl !shadow-2xl",
      },
    );
  }

  // Open employee statement and load bonus history
  async function openStatement(employee: SalaryEmployee) {
    setStatementOpen(true);
    setStatementLoading(true);
    setBonusLoading(true);
    setStatement(null);
    setBonusHistory([]);
    setStatementMonth(month);

    try {
      await Promise.all([
        refreshStatement(employee.id, month),
        loadBonusHistory(employee.id),
      ]);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to load statement.",
      );
    } finally {
      setStatementLoading(false);
      setBonusLoading(false);
    }
  }

  // Change statement month
  async function changeStatementMonth(value: string) {
    setStatementMonth(value);

    if (!statement || !value) return;

    setStatementLoading(true);

    try {
      await refreshStatement(statement.employee.id, value);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to load statement.",
      );
    } finally {
      setStatementLoading(false);
    }
  }

  // Prepare print preview
  async function openPrintPreview() {
    if (!statement || !statementMonth) return;

    setPreviewLoading(true);

    try {
      const response = await fetch(
        `/api/employee-salary/${statement.employee.id}?month=${statementMonth}`,
        { cache: "no-store" },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not load salary details.");
      }

      if (!data.salaryBreakdown) {
        throw new Error(
          "Salary breakdown is missing from the employee salary API.",
        );
      }

      setStatement(data);
      setPreviewBreakdown(data.salaryBreakdown);
      setPrintPreviewOpen(true);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to prepare statement preview.",
      );
    } finally {
      setPreviewLoading(false);
    }
  }

  function printStatement() {
    window.print();
  }

  // Delete payment transaction
  function deleteTransaction(transaction: Transaction) {
    if (!statement) return;

    const employeeId = statement.employee.id;
    const selectedMonth = statementMonth;

    const confirmed = window.confirm(
      `Delete this ${transaction.transaction_type.toLowerCase()} payment of ${formatMoney(
        transaction.amount,
      )}?`,
    );

    if (!confirmed) return;

    setDeletingTransactionId(transaction.id);

    void (async () => {
      try {
        const response = await fetch(
          `/api/employee-salary/${employeeId}?transactionId=${transaction.id}`,
          { method: "DELETE" },
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Failed to delete transaction.");
        }

        toast.success(data.message || "Transaction deleted successfully.");

        await fetchEmployees();
        await refreshStatement(employeeId, selectedMonth);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Delete failed.");
      } finally {
        setDeletingTransactionId(null);
      }
    })();
  }

  // Delete salary and advance transactions for selected month
  function deleteEmployeeSalary(employee: SalaryEmployee) {
    const confirmed = window.confirm(
      `Delete ${employee.full_name}'s salary report for ${month}?\n\nThis will remove the salary and advance transactions for this month. Bonus records will not be deleted.`,
    );

    if (!confirmed) return;

    setDeletingEmployeeId(employee.id);

    void (async () => {
      try {
        const response = await fetch(
          `/api/employee-salary/${employee.id}?month=${month}`,
          { method: "DELETE" },
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Failed to delete salary report.");
        }

        toast.success(data.message || "Salary report deleted successfully.");
        await fetchEmployees();
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Something went wrong.",
        );
      } finally {
        setDeletingEmployeeId(null);
      }
    })();
  }

  return (
    <div className="min-h-screen space-y-7 bg-[#080D18] p-4 text-white sm:p-6 lg:p-8">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm text-blue-400">
            <Wallet size={16} />
            Employee Management
          </div>

          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Salary Management
          </h1>

          <p className="mt-2 text-sm text-slate-400">
            Manage monthly salary, attendance, overtime, bonuses, advances and
            payments.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => openBonus()}
            className="flex items-center justify-center gap-2 rounded-xl border border-purple-500/30 bg-purple-500/10 px-4 py-3 text-sm font-semibold text-purple-300 transition hover:bg-purple-500/20"
          >
            <CircleDollarSign size={17} />
            Give Bonus
          </button>

          <button
            onClick={() => openPayment("ADVANCE")}
            className="flex items-center justify-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm font-semibold text-amber-400 transition hover:bg-amber-500/20"
          >
            <HandCoins size={17} />
            Give Advance
          </button>

          <button
            onClick={() => openPayment("SALARY")}
            className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-500"
          >
            <Plus size={17} />
            Pay Salary
          </button>
        </div>
      </div>

      {/* Month Filter */}
      <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#111827] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 text-sm text-slate-400">
          <CalendarDays size={18} />
          Salary Report Period
        </div>

        <div className="flex gap-2">
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="rounded-lg border border-white/10 bg-[#080D18] px-3 py-2 text-sm text-white outline-none focus:border-blue-500"
          />

          <button
            onClick={fetchEmployees}
            disabled={loading}
            className="rounded-lg border border-white/10 bg-white/5 p-2.5 text-slate-300 hover:bg-white/10 disabled:opacity-50"
            title="Refresh report"
          >
            <RefreshCw size={17} className={loading ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <SummaryCard
          title="Total Earned"
          value={formatMoney(totals.earned_salary)}
          subtitle="Base salary + overtime + bonus"
          icon={<CircleDollarSign size={22} />}
          color="blue"
        />

        <SummaryCard
          title="Total Bonus"
          value={formatMoney(totals.bonus_amount)}
          subtitle="Selected month bonuses"
          icon={<TrendingUp size={22} />}
          color="amber"
        />

        <SummaryCard
          title="Salary Paid"
          value={formatMoney(totals.salary_paid)}
          subtitle="Total salary payments"
          icon={<Wallet size={22} />}
          color="green"
        />

        <SummaryCard
          title="Advance Given"
          value={formatMoney(totals.advance_paid)}
          subtitle="Total advance payments"
          icon={<HandCoins size={22} />}
          color="amber"
        />

        <SummaryCard
          title="Remaining Salary"
          value={formatMoney(totals.remaining_salary)}
          subtitle="After salary and advance payments"
          icon={<CircleDollarSign size={22} />}
          color="purple"
        />
      </div>

      {/* Employee Salary Report */}
      <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#111827]">
        <div className="flex flex-col gap-4 border-b border-white/10 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold">Employee Salary Report</h2>
            <p className="mt-1 text-sm text-slate-400">
              Monthly salary, attendance, overtime and bonus breakdown.
            </p>
          </div>

          <div className="relative w-full sm:max-w-xs">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
            />

            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search employee..."
              className="w-full rounded-xl border border-white/10 bg-[#080D18] py-2.5 pl-10 pr-4 text-sm text-white outline-none focus:border-blue-500"
            />
          </div>
        </div>

        <div className="p-4 sm:p-5">
          {loading ? (
            <div className="py-16 text-center text-slate-400">
              <Loader2 className="mx-auto mb-3 animate-spin" size={25} />
              Loading salary report...
            </div>
          ) : filteredEmployees.length === 0 ? (
            <div className="py-16 text-center text-slate-400">
              <Users className="mx-auto mb-3" size={28} />
              No employees found.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 2xl:grid-cols-3">
              {filteredEmployees.map((employee) => (
                <div
                  key={employee.id}
                  className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-[#080D18] p-4 transition hover:border-blue-500/30 sm:p-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="break-words text-lg font-bold text-white">
                        {employee.full_name}
                      </h3>

                      <p className="mt-1 text-xs text-slate-500">
                        {employee.employee_code} · {employee.department}
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        {employee.designation}
                      </p>
                    </div>

                    <div className="shrink-0 rounded-xl border border-blue-500/20 bg-blue-500/10 p-3 text-blue-400">
                      <Users size={20} />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <SalaryDetail
                      title="Monthly Salary"
                      value={formatMoney(employee.monthly_salary)}
                    />
                    <SalaryDetail
                      title="Daily Rate"
                      value={formatMoney(employee.calculated_daily_rate)}
                    />
                    <SalaryDetail
                      title="Calendar Days"
                      value={`${employee.days_in_month} days`}
                    />
                    <SalaryDetail
                      title="Eligible Days"
                      value={`${employee.eligible_days} days`}
                    />
                    <SalaryDetail
                      title="Absent Days"
                      value={`${employee.absent_days} days`}
                      color="text-red-400"
                    />
                    <SalaryDetail
                      title="Absent Deduction"
                      value={formatMoney(employee.absent_deduction)}
                      color="text-red-400"
                    />
                    <SalaryDetail
                      title="Overtime Hours"
                      value={formatHours(employee.overtime_hours)}
                      color="text-cyan-400"
                    />
                    <SalaryDetail
                      title="Overtime Pay"
                      value={formatMoney(employee.overtime_pay)}
                      color="text-cyan-400"
                    />
                    <SalaryDetail
                      title="OT Hourly Rate"
                      value={formatMoney(employee.overtime_hourly_rate)}
                    />
                    <SalaryDetail
                      title="Monthly Bonus"
                      value={formatMoney(employee.bonus_amount)}
                      color="text-amber-400"
                    />
                    <SalaryDetail
                      title="Base Earned"
                      value={formatMoney(employee.base_earned_salary)}
                    />
                    <SalaryDetail
                      title="Total Earned"
                      value={formatMoney(employee.earned_salary)}
                      color="text-blue-400"
                    />
                  </div>

                  <div className="rounded-xl border border-blue-500/20 bg-blue-500/10 p-4">
                    <p className="text-xs text-blue-300">Total Earned Salary</p>
                    <p className="mt-2 text-2xl font-bold text-white">
                      {formatMoney(employee.earned_salary)}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-xl border border-green-500/20 bg-green-500/5 p-3">
                      <p className="text-xs text-slate-400">Salary Paid</p>
                      <p className="mt-2 break-words font-bold text-green-400">
                        {formatMoney(employee.salary_paid)}
                      </p>
                    </div>

                    <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3">
                      <p className="text-xs text-slate-400">Advance Given</p>
                      <p className="mt-2 break-words font-bold text-amber-400">
                        {formatMoney(employee.advance_paid)}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-xl border border-purple-500/20 bg-purple-500/10 p-4">
                    <p className="text-xs text-purple-300">Remaining Salary</p>
                    <p
                      className={`mt-2 text-2xl font-bold ${
                        employee.remaining_salary < 0
                          ? "text-red-400"
                          : "text-purple-300"
                      }`}
                    >
                      {formatMoney(employee.remaining_salary)}
                    </p>
                  </div>

                  {/* Employee Actions */}
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      onClick={() => openStatement(employee)}
                      className="flex items-center justify-center gap-2 rounded-xl border border-blue-500/20 bg-blue-500/10 px-3 py-3 text-xs font-semibold text-blue-400 transition hover:bg-blue-500/20"
                    >
                      <FileText size={16} />
                      Statement
                    </button>

                    <button
                      onClick={() => openPayment("SALARY", employee)}
                      disabled={employee.remaining_salary <= 0}
                      className="flex items-center justify-center gap-2 rounded-xl border border-green-500/20 bg-green-500/10 px-3 py-3 text-xs font-semibold text-green-400 transition hover:bg-green-500/20 disabled:cursor-not-allowed disabled:opacity-30"
                    >
                      <Banknote size={16} />
                      Pay Salary
                    </button>

                    <button
                      onClick={() => openPayment("ADVANCE", employee)}
                      className="flex items-center justify-center gap-2 rounded-xl border border-amber-500/20 bg-amber-500/10 px-3 py-3 text-xs font-semibold text-amber-400 transition hover:bg-amber-500/20"
                    >
                      <HandCoins size={16} />
                      Give Advance
                    </button>

                    <button
                      onClick={() => openBonus(employee)}
                      className="flex items-center justify-center gap-2 rounded-xl border border-purple-500/20 bg-purple-500/10 px-3 py-3 text-xs font-semibold text-purple-400 transition hover:bg-purple-500/20"
                    >
                      <CircleDollarSign size={16} />
                      Manage Bonus
                    </button>

                    <button
                      onClick={() => deleteEmployeeSalary(employee)}
                      disabled={deletingEmployeeId !== null}
                      className="col-span-2 flex items-center justify-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 px-3 py-3 text-xs font-semibold text-red-400 transition hover:bg-red-500/20 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {deletingEmployeeId === employee.id ? (
                        <Loader2 size={16} className="animate-spin" />
                      ) : (
                        <Trash2 size={16} />
                      )}
                      Delete Salary Report
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="border-t border-white/10 px-5 py-4 text-xs text-slate-500">
          Showing {filteredEmployees.length} of {reportEmployees.length}{" "}
          employees
        </div>
      </div>

      {/* Manage Bonus Modal */}

      {bonusOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-[#020617]/80 p-4 backdrop-blur-sm">
          <div className="my-auto w-full max-w-2xl overflow-hidden rounded-2xl border border-[#263244] bg-[#111827] shadow-2xl">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#263244] px-6 py-5">
              <div>
                <div className="mb-1 flex items-center gap-2">
                  <Wallet size={17} className="text-[#38BDF8]" />
                  <h2 className="text-lg font-bold text-white">
                    Manage Employee Bonus
                  </h2>
                </div>
                <p className="text-xs text-slate-400">
                  Add, view and manage bonus records for this employee.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setBonusOpen(false)}
                aria-label="Close bonus modal"
                className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white"
              >
                <X size={20} />
              </button>
            </div>

            {/* Add Bonus Form */}
            <form onSubmit={submitBonus} className="space-y-5 p-6">
              <div className="flex items-center gap-2">
                <Plus size={17} className="text-[#38BDF8]" />
                <h3 className="text-sm font-bold text-white">Add New Bonus</h3>
              </div>

              <div>
                <label className="mb-2 block text-xs font-medium text-slate-400">
                  Select Employee
                </label>
                <select
                  value={bonusForm.employeeId}
                  onChange={(e) => changeBonusEmployee(e.target.value)}
                  required
                  className="w-full rounded-xl border border-[#263244] bg-[#080D18] px-4 py-3 text-sm text-white outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                >
                  <option value="">Choose employee</option>
                  {reportEmployees.map((employee) => (
                    <option key={employee.id} value={employee.id}>
                      {employee.full_name} ({employee.employee_code})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-xs font-medium text-slate-400">
                    Bonus Month
                  </label>
                  <input
                    type="month"
                    value={bonusForm.bonusMonth}
                    onChange={(e) =>
                      setBonusForm((prev) => ({
                        ...prev,
                        bonusMonth: e.target.value,
                      }))
                    }
                    required
                    className="w-full rounded-xl border border-[#263244] bg-[#080D18] px-4 py-3 text-sm text-white outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-xs font-medium text-slate-400">
                    Bonus Amount (৳)
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={bonusForm.amount}
                    onChange={(e) =>
                      setBonusForm((prev) => ({
                        ...prev,
                        amount: e.target.value,
                      }))
                    }
                    placeholder="Enter bonus amount"
                    required
                    className="w-full rounded-xl border border-[#263244] bg-[#080D18] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs font-medium text-slate-400">
                  Notes (Optional)
                </label>
                <textarea
                  rows={3}
                  value={bonusForm.notes}
                  onChange={(e) =>
                    setBonusForm((prev) => ({
                      ...prev,
                      notes: e.target.value,
                    }))
                  }
                  placeholder="Reason for bonus..."
                  className="w-full resize-none rounded-xl border border-[#263244] bg-[#080D18] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <button
                type="submit"
                disabled={bonusSaving || !bonusForm.employeeId}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#155DFC] px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {bonusSaving ? (
                  <Loader2 size={17} className="animate-spin" />
                ) : (
                  <Plus size={17} />
                )}
                {bonusSaving ? "Saving Bonus..." : "Save Bonus"}
              </button>
            </form>

            {/* Bonus History */}
            <div className="border-t border-[#263244] px-6 py-5">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-white">
                      Bonus History
                    </h3>
                    <span className="rounded-md border border-blue-500/20 bg-blue-500/10 px-2 py-1 text-[10px] font-semibold text-blue-400">
                      {bonusHistory.length} Records
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    Previous bonus records for this employee.
                  </p>
                </div>
              </div>

              {bonusLoading ? (
                <div className="flex items-center justify-center gap-2 rounded-xl border border-[#263244] bg-[#080D18] py-10 text-sm text-slate-400">
                  <Loader2 size={18} className="animate-spin text-blue-400" />
                  Loading bonus history...
                </div>
              ) : bonusHistory.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#263244] bg-[#080D18] py-10 text-center">
                  <Wallet size={25} className="mx-auto mb-2 text-slate-600" />
                  <p className="text-sm text-slate-400">
                    No bonus records found.
                  </p>
                </div>
              ) : (
                <div className="max-h-64 space-y-3 overflow-y-auto pr-1">
                  {bonusHistory.map((bonus) => (
                    <div
                      key={bonus.id}
                      className="flex flex-col gap-3 rounded-xl border border-[#263244] bg-[#080D18] p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <p className="text-base font-bold text-amber-400">
                          {formatMoney(bonus.bonus_amount)}
                        </p>
                        <p className="mt-1 text-xs text-slate-400">
                          Bonus Month: {bonus.bonus_month}
                        </p>
                        {bonus.notes && (
                          <p className="mt-2 text-xs text-slate-500">
                            {bonus.notes}
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => deleteBonus(bonus)}
                        disabled={deletingBonusId !== null}
                        className="flex items-center justify-center gap-2 rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-400 transition hover:bg-red-500/20 disabled:opacity-50"
                      >
                        {deletingBonusId === bonus.id ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : (
                          <Trash2 size={14} />
                        )}
                        Delete Bonus
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="border-t border-[#263244] px-6 py-4">
              <button
                type="button"
                onClick={() => setBonusOpen(false)}
                disabled={bonusSaving}
                className="w-full rounded-xl border border-[#263244] bg-[#111827] px-4 py-3 text-sm font-semibold text-slate-300 transition hover:border-slate-500 hover:bg-[#1E293B]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Payment Modal */}
      {paymentOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm">
          <div className="my-auto w-full max-w-lg rounded-2xl border border-white/10 bg-[#111827] shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 p-5">
              <div>
                <h2 className="text-lg font-bold">
                  {paymentType === "SALARY"
                    ? "Record Salary Payment"
                    : "Give Employee Advance"}
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  Record an employee transaction.
                </p>
              </div>

              <button
                onClick={() => setPaymentOpen(false)}
                className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={submitPayment} className="space-y-4 p-5">
              <div>
                <label className="mb-2 block text-sm text-slate-300">
                  Select Employee
                </label>

                <select
                  required
                  value={form.employeeId}
                  onChange={(e) =>
                    setForm({ ...form, employeeId: e.target.value })
                  }
                  className="w-full rounded-xl border border-white/10 bg-[#080D18] px-4 py-3 text-sm text-white outline-none focus:border-blue-500"
                >
                  <option value="">Choose employee</option>
                  {employees.map((employee) => (
                    <option key={employee.id} value={employee.id}>
                      {employee.full_name} ({employee.employee_code})
                    </option>
                  ))}
                </select>
              </div>

              {selectedEmployee && (
                <div className="space-y-2 rounded-xl border border-white/10 bg-white/[0.03] p-4 text-sm">
                  <PaymentInfo
                    title="Monthly Salary"
                    value={formatMoney(selectedEmployee.monthly_salary)}
                  />
                  <PaymentInfo
                    title="Daily Rate"
                    value={formatMoney(selectedEmployee.calculated_daily_rate)}
                  />
                  <PaymentInfo
                    title="Absent Deduction"
                    value={formatMoney(selectedEmployee.absent_deduction)}
                    color="text-red-400"
                  />
                  <PaymentInfo
                    title="Overtime Pay"
                    value={formatMoney(selectedEmployee.overtime_pay)}
                    color="text-cyan-400"
                  />
                  <PaymentInfo
                    title="Monthly Bonus"
                    value={formatMoney(selectedEmployee.bonus_amount)}
                    color="text-amber-400"
                  />
                  <PaymentInfo
                    title="Total Earned"
                    value={formatMoney(selectedEmployee.earned_salary)}
                  />
                  <PaymentInfo
                    title="Already Paid"
                    value={formatMoney(selectedEmployee.salary_paid)}
                    color="text-green-400"
                  />
                  <PaymentInfo
                    title="Advance Given"
                    value={formatMoney(selectedEmployee.advance_paid)}
                    color="text-amber-400"
                  />

                  <div className="mt-3 flex justify-between border-t border-white/10 pt-3 font-semibold">
                    <span>Remaining Salary</span>
                    <span className="text-blue-400">
                      {formatMoney(selectedEmployee.remaining_salary)}
                    </span>
                  </div>
                </div>
              )}

              <div>
                <label className="mb-2 block text-sm text-slate-300">
                  Amount (৳)
                </label>

                <input
                  type="number"
                  required
                  min="0.01"
                  step="0.01"
                  max={
                    paymentType === "SALARY" && selectedEmployee
                      ? paymentLimit
                      : undefined
                  }
                  value={form.amount}
                  onChange={(e) => setForm({ ...form, amount: e.target.value })}
                  placeholder="Enter amount"
                  className="w-full rounded-xl border border-white/10 bg-[#080D18] px-4 py-3 text-sm text-white outline-none focus:border-blue-500"
                />

                {paymentType === "SALARY" && selectedEmployee && (
                  <p className="mt-2 text-xs text-slate-500">
                    Maximum payable: {formatMoney(paymentLimit)}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm text-slate-300">
                    Payment Date
                  </label>
                  <input
                    type="date"
                    required
                    value={form.paymentDate}
                    onChange={(e) =>
                      setForm({ ...form, paymentDate: e.target.value })
                    }
                    className="w-full rounded-xl border border-white/10 bg-[#080D18] px-3 py-3 text-sm text-white outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm text-slate-300">
                    Payment Method
                  </label>
                  <select
                    value={form.paymentMethod}
                    onChange={(e) =>
                      setForm({ ...form, paymentMethod: e.target.value })
                    }
                    className="w-full rounded-xl border border-white/10 bg-[#080D18] px-3 py-3 text-sm text-white outline-none focus:border-blue-500"
                  >
                    <option value="CASH">Cash</option>
                    <option value="BANK">Bank</option>
                    <option value="MOBILE_BANKING">Mobile Banking</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm text-slate-300">
                  Notes (Optional)
                </label>
                <textarea
                  rows={3}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Add payment details..."
                  className="w-full resize-none rounded-xl border border-white/10 bg-[#080D18] px-4 py-3 text-sm text-white outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setPaymentOpen(false)}
                  disabled={saving}
                  className="flex-1 rounded-xl border border-white/10 px-4 py-3 text-sm font-semibold text-slate-300 hover:bg-white/5"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={
                    saving ||
                    !form.employeeId ||
                    (paymentType === "SALARY" &&
                      selectedEmployee !== undefined &&
                      paymentLimit <= 0)
                  }
                  className={`flex-1 rounded-xl px-4 py-3 text-sm font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-50 ${
                    paymentType === "SALARY"
                      ? "bg-blue-600 hover:bg-blue-500"
                      : "bg-amber-600 hover:bg-amber-500"
                  }`}
                >
                  {saving ? (
                    <Loader2 className="mx-auto animate-spin" size={19} />
                  ) : paymentType === "SALARY" ? (
                    "Confirm Salary"
                  ) : (
                    "Confirm Advance"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Employee Statement Modal */}
      {statementOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-3 backdrop-blur-sm sm:p-6">
          <div className="my-auto w-full max-w-7xl rounded-2xl border border-white/10 bg-[#111827] shadow-2xl">
            <div className="flex flex-col justify-between gap-4 border-b border-white/10 p-6 sm:flex-row sm:items-center sm:p-8">
              <div>
                <h2 className="text-xl font-bold sm:text-2xl">
                  Employee Salary Statement
                </h2>
                <p className="mt-2 text-sm text-slate-400">
                  {statement?.employee.full_name || "Loading employee..."}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={openPrintPreview}
                  disabled={!statement || statementLoading || previewLoading}
                  className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {previewLoading ? (
                    <Loader2 size={17} className="animate-spin" />
                  ) : (
                    <Eye size={17} />
                  )}
                  Preview Statement
                </button>

                <button
                  onClick={() => setStatementOpen(false)}
                  className="rounded-xl p-3 text-slate-400 transition hover:bg-white/10 hover:text-white"
                  title="Close statement"
                >
                  <X size={22} />
                </button>
              </div>
            </div>

            <div className="space-y-7 p-6 sm:p-8">
              {/* Statement month */}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-lg font-bold text-white">
                    Monthly Salary Statement
                  </h3>
                  <p className="mt-1 text-sm text-slate-400">
                    Select the month to view salary calculations and payments.
                  </p>
                </div>

                <input
                  type="month"
                  value={statementMonth}
                  onChange={(e) => changeStatementMonth(e.target.value)}
                  className="rounded-xl border border-white/10 bg-[#080D18] px-4 py-3 text-sm text-white outline-none focus:border-blue-500"
                />
              </div>

              {statementLoading ? (
                <div className="py-20 text-center text-slate-400">
                  <Loader2 className="mx-auto mb-3 animate-spin" size={30} />
                  Loading statement...
                </div>
              ) : statement ? (
                <>
                  {/* Salary Breakdown */}
                  {breakdown && (
                    <div className="rounded-2xl border border-white/10 bg-[#080D18] p-5">
                      <div className="mb-5 flex items-center justify-between">
                        <h3 className="text-lg font-bold">
                          Monthly Salary Breakdown
                        </h3>
                        <span className="text-xs text-slate-500">
                          {breakdown.month}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        <BreakdownItem
                          title="Monthly Salary"
                          value={formatMoney(breakdown.monthly_salary)}
                        />
                        <BreakdownItem
                          title="Calendar Days"
                          value={`${breakdown.days_in_month} days`}
                        />
                        <BreakdownItem
                          title="Calculated Daily Rate"
                          value={formatMoney(breakdown.calculated_daily_rate)}
                        />
                        <BreakdownItem
                          title="Eligible Days"
                          value={`${breakdown.eligible_days} days`}
                        />
                        <BreakdownItem
                          title="Absent Days"
                          value={`${breakdown.absent_days} days`}
                          color="text-red-400"
                        />
                        <BreakdownItem
                          title="Absent Deduction"
                          value={formatMoney(breakdown.absent_deduction)}
                          color="text-red-400"
                        />
                        <BreakdownItem
                          title="Base Earned Salary"
                          value={formatMoney(breakdown.base_earned_salary)}
                        />
                        <BreakdownItem
                          title="Overtime Hours"
                          value={formatHours(breakdown.overtime_hours)}
                          color="text-cyan-400"
                        />
                        <BreakdownItem
                          title="Overtime Hourly Rate"
                          value={formatMoney(breakdown.overtime_hourly_rate)}
                        />
                        <BreakdownItem
                          title="Overtime Pay"
                          value={formatMoney(breakdown.overtime_pay)}
                          color="text-cyan-400"
                        />
                        <BreakdownItem
                          title="Monthly Bonus"
                          value={formatMoney(breakdown.bonus_amount)}
                          color="text-amber-400"
                        />
                        <BreakdownItem
                          title="Total Earned Salary"
                          value={formatMoney(breakdown.earned_salary)}
                          color="text-blue-400"
                        />
                        <BreakdownItem
                          title="Remaining Salary"
                          value={formatMoney(breakdown.remaining_salary)}
                          color="text-green-400"
                        />
                      </div>
                    </div>
                  )}

                  {/* Bonus History */}
                  <div className="rounded-2xl border border-purple-500/20 bg-[#080D18] p-5">
                    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <h3 className="text-lg font-bold text-white">
                          Bonus History
                        </h3>
                        <p className="mt-1 text-sm text-slate-400">
                          All bonus records for {statement.employee.full_name}
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="rounded-lg bg-purple-500/10 px-3 py-2 text-xs font-semibold text-purple-400">
                          {bonusHistory.length} Records
                        </span>

                        <button
                          onClick={() =>
                            openBonus(
                              employees.find(
                                (item) => item.id === statement.employee.id,
                              ) || {
                                id: statement.employee.id,
                                employee_code: statement.employee.employee_code,
                                full_name: statement.employee.full_name,
                                department: statement.employee.department,
                                designation: statement.employee.designation,
                                monthly_salary: Number(
                                  statement.employee.monthly_salary,
                                ),
                                daily_salary: Number(
                                  statement.employee.daily_salary,
                                ),
                                days_in_month: 0,
                                eligible_days: 0,
                                absent_days: 0,
                                calculated_daily_rate: 0,
                                absent_deduction: 0,
                                base_earned_salary: 0,
                                overtime_hours: 0,
                                overtime_hourly_rate: Number(
                                  statement.employee.overtime_hourly_rate || 0,
                                ),
                                overtime_pay: 0,
                                bonus_amount: 0,
                                earned_salary: 0,
                                salary_paid: 0,
                                advance_paid: 0,
                                remaining_salary: 0,
                              },
                            )
                          }
                          className="flex items-center gap-2 rounded-lg bg-purple-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-purple-500"
                        >
                          <Plus size={15} />
                          Manage Bonus
                        </button>
                      </div>
                    </div>

                    {bonusLoading ? (
                      <div className="py-8 text-center text-slate-400">
                        <Loader2
                          size={24}
                          className="mx-auto mb-2 animate-spin"
                        />
                        Loading bonus history...
                      </div>
                    ) : bonusHistory.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-white/10 py-8 text-center text-sm text-slate-500">
                        No bonus records found for this employee.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {bonusHistory.map((bonus) => (
                          <div
                            key={bonus.id}
                            className="flex flex-col gap-3 rounded-xl border border-white/10 bg-white/[0.025] p-4 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div>
                              <p className="font-semibold text-amber-400">
                                {formatMoney(bonus.bonus_amount)}
                              </p>

                              <p className="mt-1 text-xs text-slate-400">
                                Bonus Month: {bonus.bonus_month}
                              </p>

                              {bonus.notes && (
                                <p className="mt-1 text-xs text-slate-500">
                                  {bonus.notes}
                                </p>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={() => deleteBonus(bonus)}
                              disabled={deletingBonusId !== null}
                              className="flex items-center justify-center gap-2 rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-400 transition hover:bg-red-500/20 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              {deletingBonusId === bonus.id ? (
                                <Loader2 size={15} className="animate-spin" />
                              ) : (
                                <Trash2 size={15} />
                              )}
                              Delete Bonus
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Payment Summary */}
                  <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
                    <MiniSummary
                      title="Salary Paid"
                      amount={formatMoney(statement.summary.salary_paid)}
                      color="text-green-400"
                    />
                    <MiniSummary
                      title="Advance Given"
                      amount={formatMoney(statement.summary.advance_paid)}
                      color="text-amber-400"
                    />
                    <MiniSummary
                      title="Transactions"
                      amount={String(statement.summary.total_transactions)}
                      color="text-blue-400"
                    />
                  </div>

                  {/* Transaction History */}
                  <div>
                    <div className="mb-4">
                      <h3 className="text-lg font-bold text-white">
                        Transaction History
                      </h3>
                      <p className="mt-1 text-sm text-slate-400">
                        Salary and advance payment records
                      </p>
                    </div>

                    <div className="overflow-x-auto rounded-2xl border border-white/10">
                      <table className="w-full min-w-[950px] text-left text-sm">
                        <thead className="bg-white/[0.03] text-xs uppercase tracking-wider text-slate-400">
                          <tr>
                            <th className="px-6 py-5">Date</th>
                            <th className="px-6 py-5">Type</th>
                            <th className="px-6 py-5">Payment Method</th>
                            <th className="px-6 py-5">Salary Month</th>
                            <th className="px-6 py-5">Amount</th>
                            <th className="px-6 py-5 text-right">Actions</th>
                          </tr>
                        </thead>

                        <tbody className="divide-y divide-white/5">
                          {statement.transactions.length === 0 ? (
                            <tr>
                              <td
                                colSpan={6}
                                className="py-16 text-center text-slate-400"
                              >
                                No transactions for this month.
                              </td>
                            </tr>
                          ) : (
                            statement.transactions.map((transaction) => (
                              <tr
                                key={transaction.id}
                                className="transition hover:bg-white/[0.025]"
                              >
                                <td className="px-6 py-5 text-slate-300">
                                  {formatDate(transaction.payment_date)}
                                </td>

                                <td className="px-6 py-5">
                                  <span
                                    className={
                                      transaction.transaction_type === "SALARY"
                                        ? "inline-flex items-center gap-2 rounded-full bg-green-500/10 px-4 py-2 text-xs font-semibold text-green-400"
                                        : "inline-flex items-center gap-2 rounded-full bg-amber-500/10 px-4 py-2 text-xs font-semibold text-amber-400"
                                    }
                                  >
                                    {transaction.transaction_type ===
                                    "SALARY" ? (
                                      <ArrowDownRight size={14} />
                                    ) : (
                                      <ArrowUpRight size={14} />
                                    )}
                                    {transaction.transaction_type}
                                  </span>
                                </td>

                                <td className="px-6 py-5 text-slate-300">
                                  {transaction.payment_method.replace("_", " ")}
                                </td>

                                <td className="px-6 py-5 text-slate-400">
                                  {transaction.salary_month}
                                </td>

                                <td
                                  className={`px-6 py-5 text-base font-bold ${
                                    transaction.transaction_type === "SALARY"
                                      ? "text-green-400"
                                      : "text-amber-400"
                                  }`}
                                >
                                  {formatMoney(transaction.amount)}
                                </td>

                                <td className="px-6 py-5 text-right">
                                  <button
                                    onClick={() =>
                                      deleteTransaction(transaction)
                                    }
                                    disabled={deletingTransactionId !== null}
                                    className="inline-flex items-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-2.5 text-xs font-semibold text-red-400 transition hover:bg-red-500/20 disabled:cursor-not-allowed disabled:opacity-40"
                                    title="Delete transaction"
                                  >
                                    {deletingTransactionId ===
                                    transaction.id ? (
                                      <Loader2
                                        size={15}
                                        className="animate-spin"
                                      />
                                    ) : (
                                      <Trash2 size={15} />
                                    )}
                                    Delete
                                  </button>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Employee Information */}
                  <div className="rounded-2xl border border-white/10 bg-[#080D18] p-6 sm:p-7">
                    <h3 className="mb-6 text-lg font-bold text-white">
                      Employee Information
                    </h3>

                    <div className="grid grid-cols-1 gap-6 text-sm sm:grid-cols-2 lg:grid-cols-4">
                      <InfoItem
                        title="Employee Code"
                        value={statement.employee.employee_code}
                      />
                      <InfoItem
                        title="Department"
                        value={statement.employee.department}
                      />
                      <InfoItem
                        title="Designation"
                        value={statement.employee.designation}
                      />
                      <InfoItem
                        title="Monthly Salary"
                        value={formatMoney(statement.employee.monthly_salary)}
                      />
                      <InfoItem
                        title="Calculated Daily Rate"
                        value={formatMoney(
                          breakdown?.calculated_daily_rate ?? 0,
                        )}
                      />
                      <InfoItem
                        title="Overtime Hourly Rate"
                        value={formatMoney(
                          statement.employee.overtime_hourly_rate || 0,
                        )}
                      />
                    </div>
                  </div>
                </>
              ) : null}

              <div className="flex justify-end border-t border-white/10 pt-5">
                <button
                  onClick={() => setStatementOpen(false)}
                  className="rounded-xl border border-white/10 px-7 py-3 text-sm font-semibold text-slate-300 transition hover:bg-white/5"
                >
                  Close Statement
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* A4 Statement Preview */}
      {printPreviewOpen && statement && printData && (
        <div className="fixed inset-0 z-[70] overflow-y-auto bg-black/90 p-3 sm:p-6">
          <style jsx global>{`
            @page {
              size: A4;
              margin: 15mm;
            }

            @media print {
              body * {
                visibility: hidden !important;
              }

              #salary-print-area,
              #salary-print-area * {
                visibility: visible !important;
              }

              #salary-print-area {
                position: absolute !important;
                left: 0 !important;
                top: 0 !important;
                width: 100% !important;
                max-width: none !important;
                min-height: 0 !important;
                margin: 0 !important;
                padding: 0 !important;
                box-shadow: none !important;
              }

              .salary-preview-controls {
                display: none !important;
              }

              body {
                background: white !important;
              }
            }
          `}</style>

          <div className="salary-preview-controls no-print mx-auto mb-5 flex max-w-[850px] flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-lg font-bold text-white">
                Statement Preview
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                A4 print preview · {statementMonth}
              </p>
            </div>

            <div className="flex gap-2">
              <button
                onClick={printStatement}
                className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-500"
              >
                <Printer size={17} />
                Print
              </button>

              <button
                onClick={() => setPrintPreviewOpen(false)}
                className="flex items-center gap-2 rounded-xl border border-white/10 px-4 py-3 text-sm font-semibold text-slate-300 transition hover:bg-white/10"
              >
                <X size={17} />
                Close Preview
              </button>
            </div>
          </div>

          <div
            id="salary-print-area"
            className="mx-auto min-h-[1123px] w-full max-w-[794px] bg-white p-8 text-black shadow-2xl sm:p-12"
          >
            <div className="border-b-2 border-black pb-5 text-center">
              <h1 className="text-3xl font-extrabold tracking-wider">
                Marvellous Engineers
              </h1>
              <p className="mt-2 text-sm text-gray-600">
                Employee Salary Statement
              </p>
            </div>

            <div className="mt-7 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
              <h2 className="text-lg font-bold">Employee Information</h2>
              <p className="text-sm font-semibold">
                Salary Period: {statementMonth}
              </p>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-x-8 gap-y-5 border border-gray-300 p-5 text-sm">
              <PrintInfo
                title="Employee Name"
                value={statement.employee.full_name}
              />
              <PrintInfo
                title="Employee Code"
                value={statement.employee.employee_code}
              />
              <PrintInfo
                title="Department"
                value={statement.employee.department}
              />
              <PrintInfo
                title="Designation"
                value={statement.employee.designation}
              />
              <PrintInfo
                title="Monthly Salary"
                value={formatMoney(printData.monthly_salary)}
              />
              <PrintInfo
                title="Calendar Days in Month"
                value={`${printData.days_in_month} days`}
              />
              <PrintInfo
                title="Calculated Daily Rate"
                value={formatMoney(printData.calculated_daily_rate)}
              />
              <PrintInfo
                title="Eligible Days"
                value={`${printData.eligible_days} days`}
              />
            </div>

            <h2 className="mt-8 text-lg font-bold">Salary Calculation</h2>

            <table className="mt-4 w-full border-collapse text-sm">
              <tbody>
                <PrintRow
                  title="Monthly Salary"
                  value={formatMoney(printData.monthly_salary)}
                />
                <PrintRow
                  title="Absent Days"
                  value={`${printData.absent_days} days`}
                />
                <PrintRow
                  title="Absent Salary Deduction"
                  value={`- ${formatMoney(printData.absent_deduction)}`}
                />
                <PrintRow
                  title="Base Earned Salary"
                  value={formatMoney(printData.base_earned_salary)}
                />
                <PrintRow
                  title="Overtime Hours"
                  value={formatHours(printData.overtime_hours)}
                />
                <PrintRow
                  title="Overtime Hourly Rate"
                  value={formatMoney(printData.overtime_hourly_rate)}
                />
                <PrintRow
                  title="Overtime Pay"
                  value={formatMoney(printData.overtime_pay)}
                />
                <PrintRow
                  title="Monthly Bonus"
                  value={formatMoney(printData.bonus_amount)}
                />
                <PrintRow
                  title="Total Earned Salary"
                  value={formatMoney(previewEarnedSalary)}
                  bold
                />
              </tbody>
            </table>

            <h2 className="mt-8 text-lg font-bold">Payment Summary</h2>

            <table className="mt-4 w-full border-collapse text-sm">
              <tbody>
                <PrintRow
                  title="Total Earned Salary"
                  value={formatMoney(previewEarnedSalary)}
                />
                <PrintRow
                  title="Salary Paid"
                  value={formatMoney(previewSalaryPaid)}
                />
                <PrintRow
                  title="Advance Given"
                  value={formatMoney(previewAdvancePaid)}
                />
                <PrintRow
                  title="Remaining Salary"
                  value={formatMoney(previewRemaining)}
                  bold
                />
              </tbody>
            </table>

            <h2 className="mt-8 text-lg font-bold">Transaction History</h2>

            <div className="mt-4">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="bg-gray-100">
                    <th className="border border-gray-300 p-2">Date</th>
                    <th className="border border-gray-300 p-2">Type</th>
                    <th className="border border-gray-300 p-2">Method</th>
                    <th className="border border-gray-300 p-2">Month</th>
                    <th className="border border-gray-300 p-2 text-right">
                      Amount
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {statement.transactions.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="border border-gray-300 p-4 text-center"
                      >
                        No transactions found.
                      </td>
                    </tr>
                  ) : (
                    statement.transactions.map((transaction) => (
                      <tr key={transaction.id}>
                        <td className="border border-gray-300 p-2">
                          {formatDate(transaction.payment_date)}
                        </td>
                        <td className="border border-gray-300 p-2">
                          {transaction.transaction_type}
                        </td>
                        <td className="border border-gray-300 p-2">
                          {transaction.payment_method.replace("_", " ")}
                        </td>
                        <td className="border border-gray-300 p-2">
                          {transaction.salary_month}
                        </td>
                        <td className="border border-gray-300 p-2 text-right font-semibold">
                          {formatMoney(transaction.amount)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="mt-28 flex justify-between gap-10 text-center text-xs">
              <div className="w-44 border-t border-black pt-2">
                Employee Signature
              </div>
              <div className="w-44 border-t border-black pt-2">
                Authorized Signature
              </div>
            </div>

            <div className="mt-10 border-t border-gray-200 pt-3 text-center text-[10px] text-gray-500">
              Marvellous Engineers Employee Salary Statement · {statementMonth}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SummaryCard({
  title,
  value,
  subtitle,
  icon,
  color,
}: {
  title: string;
  value: string;
  subtitle: string;
  icon: ReactNode;
  color: "blue" | "green" | "amber" | "purple";
}) {
  const colors = {
    blue: "bg-blue-500/10 text-blue-400 border-blue-500/20",
    green: "bg-green-500/10 text-green-400 border-green-500/20",
    amber: "bg-amber-500/10 text-amber-400 border-amber-500/20",
    purple: "bg-purple-500/10 text-purple-400 border-purple-500/20",
  };

  return (
    <div className="rounded-2xl border border-white/10 bg-[#111827] p-5 transition hover:border-white/20">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-400">{title}</p>
        <div className={`rounded-xl border p-2.5 ${colors[color]}`}>{icon}</div>
      </div>

      <h3 className="mt-5 text-2xl font-bold tracking-tight text-white">
        {value}
      </h3>
      <p className="mt-2 text-xs text-slate-500">{subtitle}</p>
    </div>
  );
}

function SalaryDetail({
  title,
  value,
  color = "text-white",
}: {
  title: string;
  value: string;
  color?: string;
}) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.025] p-3">
      <p className="text-xs text-slate-500">{title}</p>
      <p className={`mt-2 break-words text-sm font-bold ${color}`}>{value}</p>
    </div>
  );
}

function PaymentInfo({
  title,
  value,
  color = "text-white",
}: {
  title: string;
  value: string;
  color?: string;
}) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-slate-400">{title}</span>
      <span className={`text-right font-medium ${color}`}>{value}</span>
    </div>
  );
}

function MiniSummary({
  title,
  amount,
  color,
}: {
  title: string;
  amount: string;
  color: string;
}) {
  return (
    <div className="flex min-h-[150px] flex-col justify-center rounded-2xl border border-white/10 bg-[#080D18] p-8">
      <p className="text-base font-medium text-slate-400">{title}</p>
      <h3 className={`mt-5 text-3xl font-bold tracking-tight ${color}`}>
        {amount}
      </h3>
    </div>
  );
}

function BreakdownItem({
  title,
  value,
  color = "text-white",
}: {
  title: string;
  value: string;
  color?: string;
}) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
      <p className="text-xs text-slate-500">{title}</p>
      <p className={`mt-2 text-lg font-bold ${color}`}>{value}</p>
    </div>
  );
}

function InfoItem({ title, value }: { title: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-slate-500">{title}</p>
      <p className="mt-2 font-semibold text-white">{value}</p>
    </div>
  );
}

function PrintInfo({ title, value }: { title: string; value: string }) {
  return (
    <div>
      <p className="text-gray-500">{title}</p>
      <p className="mt-1 font-bold">{value}</p>
    </div>
  );
}

function PrintRow({
  title,
  value,
  bold = false,
}: {
  title: string;
  value: string;
  bold?: boolean;
}) {
  return (
    <tr>
      <td className={`border border-gray-300 p-3 ${bold ? "font-bold" : ""}`}>
        {title}
      </td>
      <td
        className={`border border-gray-300 p-3 text-right ${
          bold ? "font-bold" : ""
        }`}
      >
        {value}
      </td>
    </tr>
  );
}
