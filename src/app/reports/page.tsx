"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Banknote,
  BriefcaseBusiness,
  CalendarDays,
  Download,
  FileText,
  HardHat,
  Package,
  RefreshCw,
  ShoppingCart,
  TrendingUp,
  Users,
  Wallet,
  Wrench,
} from "lucide-react";
import { toast } from "react-toastify";

type Row = Record<string, any>;

type ReportData = {
  summary: Row;
  dailySales: Row[];
  topProducts: Row[];
  serviceJobs: Row;
  projects: { summary: Row; performance: Row[] };
  projectExpenses: { summary: Row; categories: Row[] };
  attendance: Row;
  assignments: Row;
  materialPurchases: Row;
  inventory: { summary: Row; lowStock: Row[] };
};

const emptyReport: ReportData = {
  summary: {},
  dailySales: [],
  topProducts: [],
  serviceJobs: {},
  projects: { summary: {}, performance: [] },
  projectExpenses: { summary: {}, categories: [] },
  attendance: {},
  assignments: {},
  materialPurchases: {},
  inventory: { summary: {}, lowStock: [] },
};

const money = (value: unknown) =>
  `৳${Number(value || 0).toLocaleString("en-BD", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const number = (value: unknown) => Number(value || 0).toLocaleString("en-BD");

const get = (row: Row | undefined, ...keys: string[]) => {
  if (!row) return 0;

  for (const key of keys) {
    if (row[key] !== undefined && row[key] !== null) {
      return row[key];
    }
  }

  return 0;
};

const dateValue = (row: Row, ...keys: string[]) => {
  const value = get(row, ...keys);
  if (!value) return "—";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);

  return date.toLocaleDateString("en-BD", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

function Section({
  title,
  description,
  icon: Icon,
  children,
}: {
  title: string;
  description?: string;
  icon: any;
  children: React.ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-white/10 bg-[#121b2d]">
      <div className="flex items-center gap-3 border-b border-white/10 px-5 py-4">
        <div className="rounded-xl bg-cyan-400/10 p-2 text-cyan-300">
          <Icon size={19} />
        </div>
        <div>
          <h2 className="text-base font-bold text-white">{title}</h2>
          {description && (
            <p className="mt-0.5 text-xs text-slate-400">{description}</p>
          )}
        </div>
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}

function Metric({
  label,
  value,
  icon: Icon,
  color = "cyan",
  detail,
}: {
  label: string;
  value: string;
  icon: any;
  color?: string;
  detail?: string;
}) {
  const colors: Record<string, string> = {
    cyan: "bg-cyan-400/10 text-cyan-300",
    blue: "bg-blue-400/10 text-blue-300",
    green: "bg-emerald-400/10 text-emerald-300",
    orange: "bg-orange-400/10 text-orange-300",
    purple: "bg-purple-400/10 text-purple-300",
    red: "bg-red-400/10 text-red-300",
  };

  return (
    <div className="rounded-2xl border border-white/10 bg-[#121b2d] p-5 transition hover:border-cyan-400/30">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-slate-400">{label}</p>
        <div className={`rounded-xl p-2 ${colors[color] || colors.cyan}`}>
          <Icon size={19} />
        </div>
      </div>
      <p className="mt-4 break-words text-2xl font-bold text-white">{value}</p>
      {detail && <p className="mt-1 text-xs text-slate-500">{detail}</p>}
    </div>
  );
}

function Empty({ message = "No records found for this period." }) {
  return (
    <div className="rounded-xl border border-dashed border-white/10 px-4 py-10 text-center">
      <FileText className="mx-auto mb-3 text-slate-600" size={28} />
      <p className="text-sm text-slate-400">{message}</p>
    </div>
  );
}

function Table({
  columns,
  rows,
}: {
  columns: { label: string; render: (row: Row) => React.ReactNode }[];
  rows: Row[];
}) {
  if (!rows.length) return <Empty />;

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[650px] text-left text-sm">
        <thead>
          <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-slate-500">
            {columns.map((column) => (
              <th key={column.label} className="px-4 py-3 font-semibold">
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr
              key={row.id ?? index}
              className="border-b border-white/5 last:border-0 hover:bg-white/[0.02]"
            >
              {columns.map((column) => (
                <td key={column.label} className="px-4 py-3 text-slate-300">
                  {column.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function ReportsPage() {
  const [data, setData] = useState<ReportData>(emptyReport);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [startDate, setStartDate] = useState(() => {
    const date = new Date();
    date.setDate(date.getDate() - 29);
    return date.toISOString().slice(0, 10);
  });

  const [endDate, setEndDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );

  const fetchReports = useCallback(async () => {
    if (startDate > endDate) {
      toast.error("Start date cannot be after end date.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({
        startDate,
        endDate,
      });

      const response = await fetch(`/api/reports?${params.toString()}`);
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Failed to load reports.");
      }

      setData({
        ...emptyReport,
        ...result,
        projects: {
          ...emptyReport.projects,
          ...result.projects,
        },
        projectExpenses: {
          ...emptyReport.projectExpenses,
          ...result.projectExpenses,
        },
        inventory: {
          ...emptyReport.inventory,
          ...result.inventory,
        },
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Something went wrong.";

      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const exportCSV = () => {
    const rows: string[][] = [];

    const addSection = (title: string, entries: [string, unknown][]) => {
      rows.push([title]);
      entries.forEach(([label, value]) => {
        rows.push([label, String(value ?? "")]);
      });
      rows.push([]);
    };

    addSection("SALES SUMMARY", [
      ["Total invoices", get(data.summary, "totalInvoices")],
      ["Total sales", get(data.summary, "totalSales")],
      ["Total collected", get(data.summary, "totalCollected")],
      ["Outstanding", get(data.summary, "outstanding")],
      ["Average invoice", get(data.summary, "averageInvoice")],
      ["Total discount", get(data.summary, "totalDiscount")],
    ]);

    addSection("SERVICE JOBS", [
      ["Total jobs", get(data.serviceJobs, "totalJobs")],
      ["Pending", get(data.serviceJobs, "pendingJobs")],
      ["Scheduled", get(data.serviceJobs, "scheduledJobs")],
      ["In progress", get(data.serviceJobs, "inProgressJobs")],
      ["Completed", get(data.serviceJobs, "completedJobs")],
      ["Cancelled", get(data.serviceJobs, "cancelledJobs")],
      [
        "Completed service value",
        get(data.serviceJobs, "completedServiceValue"),
      ],
    ]);

    addSection("PROJECT SUMMARY", [
      ["Total projects", get(data.projects.summary, "totalProjects")],
      ["Active projects", get(data.projects.summary, "activeProjects")],
      ["Completed projects", get(data.projects.summary, "completedProjects")],
      ["Contract value", get(data.projects.summary, "totalContractValue")],
      ["Project expenses", get(data.projects.summary, "totalExpenses")],
      ["Labour cost", get(data.projects.summary, "totalLaborCost")],
      ["Estimated profit", get(data.projects.summary, "estimatedProfit")],
    ]);

    addSection("ATTENDANCE AND LABOUR", [
      ["Attendance records", get(data.attendance, "totalAttendanceRecords")],
      ["Employees", get(data.attendance, "totalEmployees")],
      ["Present days", get(data.attendance, "presentDays")],
      ["Absent days", get(data.attendance, "absentDays")],
      ["Half days", get(data.attendance, "halfDays")],
      ["Overtime hours", get(data.attendance, "totalOvertimeHours")],
      ["Total labour cost", get(data.attendance, "totalLaborCost")],
    ]);

    addSection("MATERIAL PURCHASES", [
      ["Purchases", get(data.materialPurchases, "totalPurchases")],
      ["Purchase amount", get(data.materialPurchases, "totalPurchaseAmount")],
      ["Paid", get(data.materialPurchases, "totalPurchasePaid")],
      ["Due", get(data.materialPurchases, "totalPurchaseDue")],
    ]);

    addSection("INVENTORY", [
      ["Total materials", get(data.inventory.summary, "totalMaterials")],
      ["Low stock", get(data.inventory.summary, "lowStockMaterials")],
      ["Out of stock", get(data.inventory.summary, "outOfStockMaterials")],
      ["Inventory value", get(data.inventory.summary, "inventoryValue")],
    ]);

    const addTable = (
      title: string,
      headers: string[],
      entries: Row[],
      keys: string[][],
    ) => {
      rows.push([title], headers);

      entries.forEach((entry) => {
        rows.push(
          keys.map((keyOptions) => String(get(entry, ...keyOptions) ?? "")),
        );
      });

      rows.push([]);
    };

    addTable(
      "DAILY SALES",
      ["Date", "Invoices", "Sales", "Collected"],
      data.dailySales,
      [
        ["saleDate", "date", "created_at", "sale_date"],
        ["invoiceCount", "totalInvoices", "total_invoices"],
        ["totalSales", "sales", "total_sales"],
        ["totalCollected", "collected", "total_collected"],
      ],
    );

    addTable(
      "TOP PRODUCTS",
      ["Product", "Quantity", "Sales"],
      data.topProducts,
      [
        ["itemName", "item_name", "productName", "name"],
        ["totalQuantity", "quantity", "total_quantity"],
        ["totalSales", "sales", "lineTotal", "line_total"],
      ],
    );

    addTable(
      "PROJECT PERFORMANCE",
      ["Project", "Status", "Contract", "Expenses", "Labour", "Profit"],
      data.projects.performance,
      [
        ["projectName", "project_name"],
        ["status"],
        ["contractAmount", "contract_amount"],
        ["totalExpenses", "total_expenses"],
        ["laborCost", "totalLaborCost", "labor_cost"],
        ["estimatedProfit", "estimated_profit"],
      ],
    );

    addTable(
      "PROJECT EXPENSE CATEGORIES",
      ["Category", "Entries", "Amount"],
      data.projectExpenses.categories,
      [
        ["category"],
        ["entryCount", "totalEntries", "entry_count"],
        ["totalExpenses", "totalAmount", "total_amount"],
      ],
    );

    addTable(
      "LOW STOCK MATERIALS",
      ["Material", "Code", "Current stock", "Minimum stock"],
      data.inventory.lowStock,
      [
        ["materialName", "material_name"],
        ["materialCode", "material_code"],
        ["currentStock", "current_stock"],
        ["minimumStock", "minimum_stock"],
      ],
    );

    const csv = rows
      .map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","),
      )
      .join("\n");

    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `airdesk-report-${startDate}-to-${endDate}.csv`;
    link.click();

    URL.revokeObjectURL(url);
    toast.success("Report exported successfully.");
  };

  const sales = data.summary;
  const projects = data.projects.summary;
  const expenses = data.projectExpenses.summary;
  const attendance = data.attendance;
  const purchases = data.materialPurchases;
  const inventory = data.inventory.summary;
  const jobs = data.serviceJobs;
  const assignments = data.assignments;

  const projectRows = data.projects.performance;
  const expenseRows = data.projectExpenses.categories;
  const lowStockRows = data.inventory.lowStock;

  const totalReportRecords = useMemo(
    () =>
      data.dailySales.length +
      data.topProducts.length +
      projectRows.length +
      expenseRows.length +
      lowStockRows.length,
    [data, projectRows, expenseRows, lowStockRows],
  );

  return (
    <main className="min-h-screen bg-[#0b1120] p-4 text-white md:p-7">
      <div className="mx-auto max-w-[1600px] space-y-7">
        {/* Header */}
        <div className="flex flex-col justify-between gap-5 xl:flex-row xl:items-center">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm text-cyan-300">
              <BarChart3 size={17} />
              BUSINESS ANALYTICS
            </div>
            <h1 className="text-3xl font-bold tracking-tight md:text-4xl">
              Reports & Analytics
            </h1>
            <p className="mt-2 text-sm text-slate-400">
              Monitor sales, projects, expenses, employees and inventory.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              onClick={fetchReports}
              disabled={loading}
              className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#121b2d] px-4 py-3 text-sm font-semibold text-slate-200 transition hover:border-cyan-400/40 disabled:opacity-50"
            >
              <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
              Refresh
            </button>

            <button
              onClick={exportCSV}
              disabled={loading}
              className="flex items-center gap-2 rounded-xl bg-cyan-500 px-4 py-3 text-sm font-bold text-[#06111f] transition hover:bg-cyan-400 disabled:opacity-50"
            >
              <Download size={17} />
              Export CSV
            </button>
          </div>
        </div>

        {/* Date filters */}
        <div className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-[#121b2d] p-5 md:flex-row md:items-end">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-300">
            <CalendarDays size={18} className="text-cyan-300" />
            Report period
          </div>

          <div className="grid flex-1 gap-3 sm:grid-cols-2">
            <label className="text-xs text-slate-400">
              Start date
              <input
                type="date"
                value={startDate}
                max={endDate}
                onChange={(event) => setStartDate(event.target.value)}
                className="mt-2 w-full rounded-xl border border-white/10 bg-[#0b1120] px-4 py-3 text-sm text-white outline-none focus:border-cyan-400"
              />
            </label>

            <label className="text-xs text-slate-400">
              End date
              <input
                type="date"
                value={endDate}
                min={startDate}
                onChange={(event) => setEndDate(event.target.value)}
                className="mt-2 w-full rounded-xl border border-white/10 bg-[#0b1120] px-4 py-3 text-sm text-white outline-none focus:border-cyan-400"
              />
            </label>
          </div>
        </div>

        {loading ? (
          <div className="rounded-2xl border border-white/10 bg-[#121b2d] py-24 text-center">
            <RefreshCw
              className="mx-auto mb-4 animate-spin text-cyan-300"
              size={30}
            />
            <p className="text-sm text-slate-400">
              Loading business reports...
            </p>
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-red-400/20 bg-red-400/5 p-8 text-center">
            <AlertTriangle className="mx-auto mb-3 text-red-400" size={30} />
            <h2 className="font-bold text-white">Unable to load reports</h2>
            <p className="mt-2 text-sm text-red-300">{error}</p>
            <button
              onClick={fetchReports}
              className="mt-5 rounded-xl bg-red-500 px-5 py-2.5 text-sm font-bold text-white hover:bg-red-400"
            >
              Try again
            </button>
          </div>
        ) : (
          <>
            {/* Sales overview */}
            <div>
              <div className="mb-4 flex items-center gap-2">
                <TrendingUp className="text-cyan-300" size={20} />
                <h2 className="text-xl font-bold">Sales overview</h2>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                <Metric
                  label="Total sales"
                  value={money(get(sales, "totalSales"))}
                  icon={Banknote}
                  color="cyan"
                />
                <Metric
                  label="Total collected"
                  value={money(get(sales, "totalCollected"))}
                  icon={Wallet}
                  color="green"
                />
                <Metric
                  label="Outstanding"
                  value={money(get(sales, "outstanding"))}
                  icon={Activity}
                  color="orange"
                />
                <Metric
                  label="Total invoices"
                  value={number(get(sales, "totalInvoices"))}
                  icon={FileText}
                  color="blue"
                />
                <Metric
                  label="Average invoice"
                  value={money(get(sales, "averageInvoice"))}
                  icon={BarChart3}
                  color="purple"
                />
                <Metric
                  label="Total discounts"
                  value={money(get(sales, "totalDiscount"))}
                  icon={ShoppingCart}
                  color="red"
                />
              </div>
            </div>

            {/* Daily sales */}
            <Section
              title="Daily sales"
              description="Sales and collections grouped by date"
              icon={CalendarDays}
            >
              <Table
                rows={data.dailySales}
                columns={[
                  {
                    label: "Date",
                    render: (row) =>
                      dateValue(
                        row,
                        "saleDate",
                        "date",
                        "created_at",
                        "sale_date",
                      ),
                  },
                  {
                    label: "Invoices",
                    render: (row) =>
                      number(
                        get(
                          row,
                          "invoiceCount",
                          "totalInvoices",
                          "total_invoices",
                        ),
                      ),
                  },
                  {
                    label: "Sales",
                    render: (row) =>
                      money(get(row, "totalSales", "sales", "total_sales")),
                  },
                  {
                    label: "Collected",
                    render: (row) =>
                      money(
                        get(
                          row,
                          "totalCollected",
                          "collected",
                          "total_collected",
                        ),
                      ),
                  },
                ]}
              />
            </Section>

            {/* Products */}
            <Section
              title="Top-selling products"
              description="Products ranked by sales performance"
              icon={Package}
            >
              <Table
                rows={data.topProducts}
                columns={[
                  {
                    label: "Product",
                    render: (row) => (
                      <span className="font-semibold text-white">
                        {get(
                          row,
                          "itemName",
                          "item_name",
                          "productName",
                          "name",
                        ) || "Unknown product"}
                      </span>
                    ),
                  },
                  {
                    label: "Quantity sold",
                    render: (row) =>
                      number(
                        get(row, "totalQuantity", "quantity", "total_quantity"),
                      ),
                  },
                  {
                    label: "Sales amount",
                    render: (row) =>
                      money(
                        get(
                          row,
                          "totalSales",
                          "sales",
                          "lineTotal",
                          "line_total",
                        ),
                      ),
                  },
                ]}
              />
            </Section>

            {/* Service jobs */}
            <div>
              <div className="mb-4 flex items-center gap-2">
                <Wrench className="text-cyan-300" size={20} />
                <h2 className="text-xl font-bold">Service jobs</h2>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Metric
                  label="Total jobs"
                  value={number(get(jobs, "totalJobs"))}
                  icon={Wrench}
                />
                <Metric
                  label="Pending"
                  value={number(get(jobs, "pendingJobs"))}
                  icon={Activity}
                  color="orange"
                />
                <Metric
                  label="Scheduled"
                  value={number(get(jobs, "scheduledJobs"))}
                  icon={CalendarDays}
                  color="blue"
                />
                <Metric
                  label="In progress"
                  value={number(get(jobs, "inProgressJobs"))}
                  icon={RefreshCw}
                  color="purple"
                />
                <Metric
                  label="Completed"
                  value={number(get(jobs, "completedJobs"))}
                  icon={TrendingUp}
                  color="green"
                />
                <Metric
                  label="Cancelled"
                  value={number(get(jobs, "cancelledJobs"))}
                  icon={AlertTriangle}
                  color="red"
                />
                <Metric
                  label="Completed service value"
                  value={money(get(jobs, "completedServiceValue"))}
                  icon={Banknote}
                  color="cyan"
                />
              </div>
            </div>

            {/* Project overview */}
            <div>
              <div className="mb-4 flex items-center gap-2">
                <BriefcaseBusiness className="text-cyan-300" size={20} />
                <h2 className="text-xl font-bold">Project overview</h2>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                <Metric
                  label="Total projects"
                  value={number(get(projects, "totalProjects"))}
                  icon={BriefcaseBusiness}
                />
                <Metric
                  label="Active projects"
                  value={number(get(projects, "activeProjects"))}
                  icon={Activity}
                  color="green"
                />
                <Metric
                  label="Planning projects"
                  value={number(get(projects, "planningProjects"))}
                  icon={CalendarDays}
                  color="blue"
                />
                <Metric
                  label="On-hold projects"
                  value={number(get(projects, "onHoldProjects"))}
                  icon={AlertTriangle}
                  color="orange"
                />
                <Metric
                  label="Completed projects"
                  value={number(get(projects, "completedProjects"))}
                  icon={TrendingUp}
                  color="green"
                />
                <Metric
                  label="Cancelled projects"
                  value={number(get(projects, "cancelledProjects"))}
                  icon={BriefcaseBusiness}
                  color="red"
                />
                <Metric
                  label="Contract value"
                  value={money(get(projects, "totalContractValue"))}
                  icon={Banknote}
                />
                <Metric
                  label="Estimated budget"
                  value={money(get(projects, "totalEstimatedBudget"))}
                  icon={Wallet}
                  color="purple"
                />
                <Metric
                  label="Estimated profit"
                  value={money(get(projects, "estimatedProfit"))}
                  icon={TrendingUp}
                  color="green"
                />
              </div>
            </div>

            {/* Project performance */}
            <Section
              title="Project performance"
              description="Contract value, expenses, labour cost and estimated profit"
              icon={BriefcaseBusiness}
            >
              <Table
                rows={projectRows}
                columns={[
                  {
                    label: "Project",
                    render: (row) => (
                      <div>
                        <p className="font-semibold text-white">
                          {get(row, "projectName", "project_name") ||
                            "Unnamed project"}
                        </p>
                        <p className="text-xs text-slate-500">
                          {get(row, "projectCode", "project_code")}
                        </p>
                      </div>
                    ),
                  },
                  {
                    label: "Status",
                    render: (row) => (
                      <span className="rounded-full bg-cyan-400/10 px-2.5 py-1 text-xs text-cyan-300">
                        {get(row, "status") || "—"}
                      </span>
                    ),
                  },
                  {
                    label: "Contract",
                    render: (row) =>
                      money(get(row, "contractAmount", "contract_amount")),
                  },
                  {
                    label: "Expenses",
                    render: (row) =>
                      money(get(row, "totalExpenses", "total_expenses")),
                  },
                  {
                    label: "Labour cost",
                    render: (row) =>
                      money(
                        get(row, "laborCost", "totalLaborCost", "labor_cost"),
                      ),
                  },
                  {
                    label: "Estimated profit",
                    render: (row) => (
                      <span className="font-semibold text-emerald-300">
                        {money(get(row, "estimatedProfit", "estimated_profit"))}
                      </span>
                    ),
                  },
                ]}
              />
            </Section>

            {/* Project expenses */}
            <div>
              <div className="mb-4 flex items-center gap-2">
                <Wallet className="text-cyan-300" size={20} />
                <h2 className="text-xl font-bold">Project expenses</h2>
              </div>

              <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Metric
                  label="Expense entries"
                  value={number(get(expenses, "totalExpenseEntries"))}
                  icon={FileText}
                />
                <Metric
                  label="Total expenses"
                  value={money(get(expenses, "totalExpenses"))}
                  icon={Wallet}
                  color="orange"
                />
                <Metric
                  label="Paid expenses"
                  value={money(get(expenses, "totalPaid"))}
                  icon={Banknote}
                  color="green"
                />
                <Metric
                  label="Unpaid expenses"
                  value={money(get(expenses, "totalUnpaid"))}
                  icon={AlertTriangle}
                  color="red"
                />
              </div>

              <Section
                title="Expense categories"
                description="Expense breakdown by category"
                icon={BarChart3}
              >
                <Table
                  rows={expenseRows}
                  columns={[
                    {
                      label: "Category",
                      render: (row) => (
                        <span className="font-semibold text-white">
                          {get(row, "category") || "Uncategorized"}
                        </span>
                      ),
                    },
                    {
                      label: "Entries",
                      render: (row) =>
                        number(
                          get(row, "entryCount", "totalEntries", "entry_count"),
                        ),
                    },
                    {
                      label: "Total amount",
                      render: (row) =>
                        money(
                          get(
                            row,
                            "totalExpenses",
                            "totalAmount",
                            "total_amount",
                          ),
                        ),
                    },
                  ]}
                />
              </Section>
            </div>

            {/* Employee attendance */}
            <div>
              <div className="mb-4 flex items-center gap-2">
                <Users className="text-cyan-300" size={20} />
                <h2 className="text-xl font-bold">Team & labour</h2>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Metric
                  label="Attendance records"
                  value={number(get(attendance, "totalAttendanceRecords"))}
                  icon={FileText}
                />
                <Metric
                  label="Employees"
                  value={number(get(attendance, "totalEmployees"))}
                  icon={Users}
                  color="blue"
                />
                <Metric
                  label="Present days"
                  value={number(get(attendance, "presentDays"))}
                  icon={TrendingUp}
                  color="green"
                />
                <Metric
                  label="Absent days"
                  value={number(get(attendance, "absentDays"))}
                  icon={AlertTriangle}
                  color="red"
                />
                <Metric
                  label="Half days"
                  value={number(get(attendance, "halfDays"))}
                  icon={CalendarDays}
                  color="orange"
                />
                <Metric
                  label="Overtime days"
                  value={number(get(attendance, "overtimeDays"))}
                  icon={Activity}
                  color="purple"
                />
                <Metric
                  label="Overtime hours"
                  value={number(get(attendance, "totalOvertimeHours"))}
                  icon={HardHat}
                />
                <Metric
                  label="Wages"
                  value={money(get(attendance, "totalWages"))}
                  icon={Banknote}
                  color="blue"
                />
                <Metric
                  label="Overtime cost"
                  value={money(get(attendance, "totalOvertimeCost"))}
                  icon={Wallet}
                  color="orange"
                />
                <Metric
                  label="Total labour cost"
                  value={money(get(attendance, "totalLaborCost"))}
                  icon={TrendingUp}
                  color="green"
                />
              </div>
            </div>

            {/* Assignments */}
            <Section
              title="Project employee assignments"
              description="Employee allocation across projects"
              icon={HardHat}
            >
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
                <Metric
                  label="Total assignments"
                  value={number(get(assignments, "totalAssignments"))}
                  icon={FileText}
                />
                <Metric
                  label="Assigned employees"
                  value={number(get(assignments, "assignedEmployees"))}
                  icon={Users}
                  color="blue"
                />
                <Metric
                  label="Active assignments"
                  value={number(get(assignments, "activeAssignments"))}
                  icon={Activity}
                  color="green"
                />
                <Metric
                  label="Completed assignments"
                  value={number(get(assignments, "completedAssignments"))}
                  icon={TrendingUp}
                  color="cyan"
                />
                <Metric
                  label="Removed assignments"
                  value={number(get(assignments, "removedAssignments"))}
                  icon={AlertTriangle}
                  color="red"
                />
              </div>
            </Section>

            {/* Material purchases */}
            <div>
              <div className="mb-4 flex items-center gap-2">
                <ShoppingCart className="text-cyan-300" size={20} />
                <h2 className="text-xl font-bold">Material purchases</h2>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                <Metric
                  label="Total purchases"
                  value={number(get(purchases, "totalPurchases"))}
                  icon={ShoppingCart}
                />
                <Metric
                  label="Purchase subtotal"
                  value={money(get(purchases, "totalPurchaseSubtotal"))}
                  icon={FileText}
                />
                <Metric
                  label="Purchase discount"
                  value={money(get(purchases, "totalPurchaseDiscount"))}
                  icon={TrendingUp}
                  color="purple"
                />
                <Metric
                  label="Purchase amount"
                  value={money(get(purchases, "totalPurchaseAmount"))}
                  icon={Banknote}
                />
                <Metric
                  label="Amount paid"
                  value={money(get(purchases, "totalPurchasePaid"))}
                  icon={Wallet}
                  color="green"
                />
                <Metric
                  label="Purchase due"
                  value={money(get(purchases, "totalPurchaseDue"))}
                  icon={AlertTriangle}
                  color="orange"
                />
              </div>
            </div>

            {/* Inventory */}
            <div>
              <div className="mb-4 flex items-center gap-2">
                <Package className="text-cyan-300" size={20} />
                <h2 className="text-xl font-bold">Inventory health</h2>
              </div>

              <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Metric
                  label="Total materials"
                  value={number(get(inventory, "totalMaterials"))}
                  icon={Package}
                />
                <Metric
                  label="Low-stock materials"
                  value={number(get(inventory, "lowStockMaterials"))}
                  icon={AlertTriangle}
                  color="orange"
                />
                <Metric
                  label="Out of stock"
                  value={number(get(inventory, "outOfStockMaterials"))}
                  icon={AlertTriangle}
                  color="red"
                />
                <Metric
                  label="Inventory value"
                  value={money(get(inventory, "inventoryValue"))}
                  icon={Banknote}
                  color="green"
                />
              </div>

              <Section
                title="Low-stock materials"
                description="Materials that have reached or fallen below their minimum stock level"
                icon={AlertTriangle}
              >
                <Table
                  rows={lowStockRows}
                  columns={[
                    {
                      label: "Material",
                      render: (row) => (
                        <span className="font-semibold text-white">
                          {get(row, "materialName", "material_name") ||
                            "Unknown material"}
                        </span>
                      ),
                    },
                    {
                      label: "Code",
                      render: (row) =>
                        get(row, "materialCode", "material_code") || "—",
                    },
                    {
                      label: "Category",
                      render: (row) => get(row, "category") || "—",
                    },
                    {
                      label: "Current stock",
                      render: (row) =>
                        number(get(row, "currentStock", "current_stock")),
                    },
                    {
                      label: "Minimum stock",
                      render: (row) =>
                        number(get(row, "minimumStock", "minimum_stock")),
                    },
                    {
                      label: "Unit",
                      render: (row) => get(row, "unit") || "—",
                    },
                  ]}
                />
              </Section>
            </div>

            {/* Footer */}
            <div className="flex flex-col justify-between gap-2 border-t border-white/10 pt-5 text-xs text-slate-500 sm:flex-row">
              <p>
                AirDesk POS · Reports generated for {startDate} to {endDate}
              </p>
              <p>
                {number(totalReportRecords)} detailed records in this report
              </p>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
