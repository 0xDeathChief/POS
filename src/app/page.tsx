import Link from "next/link";
import StatCard from "@/components/dashboard/stat-card";
import SalesChart from "@/components/dashboard/sales-chart";
import RecentInvoices from "@/components/dashboard/recent-invoices";
import type { RowDataPacket } from "mysql2";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Boxes,
  BriefcaseBusiness,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  Plus,
  ShoppingCart,
  Snowflake,
  Wrench,
} from "lucide-react";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

const money = (value: number) =>
  `৳${value.toLocaleString("en-BD", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

interface SummaryRow extends RowDataPacket {
  revenue: string | number;
  invoices: number;
  outstanding: string | number;
}

interface AmountRow extends RowDataPacket {
  amount: string | number;
}

interface CountRow extends RowDataPacket {
  count: number;
}

interface StockRow extends RowDataPacket {
  id: number;
  name: string;
  sku: string | null;
  stock: number;
  lowStockAt: number;
}

interface RecentSaleRow extends RowDataPacket {
  invoiceNo: string;
  customer: string;
  total: string | number;
  status: "PAID" | "DUE" | "VOID";
  date: string;
}

interface SalesDayRow extends RowDataPacket {
  dayKey: string;
  revenue: string | number;
}

function getLastSevenDays() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() - (6 - index));

    const dayKey = [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0"),
    ].join("-");

    return {
      dayKey,
      label: date.toLocaleDateString("en", {
        weekday: "short",
      }),
      revenue: 0,
    };
  });
}

export default async function Home() {
  let connected = true;

  let revenue = 0;
  let invoices = 0;
  let outstanding = 0;
  let expenses = 0;
  let activeItems = 0;

  let lowStockItems: StockRow[] = [];
  let recentSales: RecentSaleRow[] = [];
  let salesDays = getLastSevenDays();

  try {
    // 1. Sales summary for the last 30 days
    const [summaryRows] = await db.execute<SummaryRow[]>(
      `SELECT
        COALESCE(SUM(total), 0) AS revenue,
        COUNT(*) AS invoices,
        COALESCE(
          SUM(
            CASE
              WHEN status = 'DUE' THEN total - paid
              ELSE 0
            END
          ), 0
        ) AS outstanding
      FROM sales
      WHERE status <> 'VOID'
        AND created_at >= CURDATE() - INTERVAL 29 DAY`,
    );

    // 2. Business expenses
    const [expenseRows] = await db.execute<AmountRow[]>(
      `SELECT
        COALESCE(SUM(amount), 0) AS amount
      FROM expenses
      WHERE created_at >= CURDATE() - INTERVAL 29 DAY`,
    );

    // 3. Active inventory count
    const [itemCountRows] = await db.execute<CountRow[]>(
      `SELECT COUNT(*) AS count
       FROM items
       WHERE active = 1`,
    );

    // 4. Low stock products
    const [stockRows] = await db.execute<StockRow[]>(
      `SELECT
        id,
        name,
        sku,
        stock,
        low_stock_at AS lowStockAt
      FROM items
      WHERE active = 1
        AND item_type = 'PRODUCT'
        AND stock <= low_stock_at
      ORDER BY stock ASC, name ASC
      LIMIT 5`,
    );

    // 5. Recent invoices
    const [recentRows] = await db.execute<RecentSaleRow[]>(
      `SELECT
        s.invoice_no AS invoiceNo,
        COALESCE(c.name, 'Walk-in customer') AS customer,
        s.total,
        s.status,
        DATE_FORMAT(s.created_at, '%d %b %Y') AS date
      FROM sales s
      LEFT JOIN customers c ON c.id = s.customer_id
      WHERE s.status <> 'VOID'
      ORDER BY s.created_at DESC
      LIMIT 5`,
    );

    // 6. Daily sales for the last seven days
    const [salesRows] = await db.execute<SalesDayRow[]>(
      `SELECT
        DATE_FORMAT(created_at, '%Y-%m-%d') AS dayKey,
        COALESCE(SUM(total), 0) AS revenue
      FROM sales
      WHERE status <> 'VOID'
        AND created_at >= CURDATE() - INTERVAL 6 DAY
      GROUP BY dayKey
      ORDER BY dayKey`,
    );

    const summary = summaryRows[0];

    revenue = Number(summary?.revenue ?? 0);
    invoices = Number(summary?.invoices ?? 0);
    outstanding = Number(summary?.outstanding ?? 0);

    expenses = Number(expenseRows[0]?.amount ?? 0);
    activeItems = Number(itemCountRows[0]?.count ?? 0);

    lowStockItems = stockRows;
    recentSales = recentRows;

    const salesByDate = new Map<string, number>(
      salesRows.map((row) => [row.dayKey, Number(row.revenue)]),
    );

    salesDays = salesDays.map((day) => ({
      ...day,
      revenue: salesByDate.get(day.dayKey) ?? 0,
    }));
  } catch (error) {
    console.error("Dashboard database error:", error);
    connected = false;
  }

  return (
    <main className="min-h-screen space-y-8 bg-[#0b1120] p-4 text-white md:p-7 xl:p-9">
      <div className="mx-auto max-w-[1600px] space-y-8">
        {/* TOP HEADER */}
        <header className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div>
            <div className="mb-3 flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-cyan-400 shadow-[0_0_12px_rgba(34,211,238,0.8)]" />
              <span className="text-xs font-bold tracking-[0.2em] text-cyan-300">
                AIRDESK / BUSINESS OVERVIEW
              </span>
            </div>

            <h1 className="text-3xl font-bold tracking-tight text-white md:text-4xl">
              Dashboard
              <span className="ml-2 text-cyan-400">.</span>
            </h1>

            <p className="mt-2 text-sm text-slate-400 md:text-base">
              Your HVAC business performance at a glance.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#121b2d] px-4 py-3">
              <CalendarDays size={16} className="text-cyan-300" />
              <span className="text-sm text-slate-300">Last 30 days</span>
            </div>

            <Link
              href="/pos"
              className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-5 py-3 text-sm font-bold text-[#07111e] shadow-[0_0_22px_rgba(34,211,238,0.15)] transition hover:bg-cyan-300"
            >
              <Plus size={17} />
              New sale
            </Link>
          </div>
        </header>

        {/* DATABASE STATUS */}
        <div
          className={`flex items-center justify-between gap-4 rounded-xl border px-4 py-3 ${
            connected
              ? "border-emerald-400/15 bg-emerald-400/[0.05]"
              : "border-red-400/20 bg-red-400/[0.06]"
          }`}
        >
          <div className="flex items-center gap-3">
            {connected ? (
              <CheckCircle2 size={18} className="text-emerald-400" />
            ) : (
              <AlertTriangle size={18} className="text-red-400" />
            )}

            <div>
              <p className="text-sm font-semibold text-white">
                {connected
                  ? "Database connection active"
                  : "MySQL connection is not ready"}
              </p>
              <p className="mt-0.5 text-xs text-slate-400">
                {connected
                  ? "Your dashboard data is connected and up to date."
                  : "Check DATABASE_URL and your database configuration."}
              </p>
            </div>
          </div>

          <span
            className={`hidden rounded-full px-3 py-1 text-[10px] font-bold tracking-wider sm:inline-flex ${
              connected
                ? "bg-emerald-400/10 text-emerald-300"
                : "bg-red-400/10 text-red-300"
            }`}
          >
            {connected ? "ONLINE" : "OFFLINE"}
          </span>
        </div>

        {/* WELCOME HERO */}
        <section className="relative isolate overflow-hidden rounded-3xl border border-cyan-400/15 bg-gradient-to-br from-[#142b42] via-[#102136] to-[#101827] p-6 md:p-9">
          {/* Decorative background */}
          <div className="pointer-events-none absolute -right-16 -top-28 -z-10 h-80 w-80 rounded-full bg-cyan-400/10 blur-[90px]" />
          <div className="pointer-events-none absolute -bottom-32 right-1/4 -z-10 h-64 w-64 rounded-full bg-blue-500/10 blur-[80px]" />

          <div className="relative flex flex-col items-center justify-between gap-10 lg:flex-row">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-cyan-300/20 bg-cyan-300/10 px-3 py-1.5 text-[10px] font-bold tracking-[0.18em] text-cyan-200">
                <Snowflake size={13} />
                YOUR HVAC CONTROL ROOM
              </span>

              <h2 className="mt-6 text-3xl font-bold leading-tight tracking-tight text-white md:text-5xl">
                Keep your business
                <br />
                <span className="text-cyan-300">running smoothly.</span>
              </h2>

              <p className="mt-4 max-w-lg text-sm leading-7 text-slate-300 md:text-base">
                Manage sales, monitor inventory and stay on top of your service
                operations — all from one place.
              </p>

              <div className="mt-7 flex flex-wrap gap-3">
                <Link
                  href="/pos"
                  className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-5 py-3 text-sm font-bold text-[#07111e] transition hover:bg-cyan-300"
                >
                  <ShoppingCart size={17} />
                  Create a sale
                  <ArrowRight size={16} />
                </Link>

                <Link
                  href="/reports"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-5 py-3 text-sm font-semibold text-white transition hover:border-cyan-300/40 hover:bg-white/[0.08]"
                >
                  View reports
                  <ExternalLink size={15} />
                </Link>
              </div>
            </div>

            {/* HVAC visual */}
            <div className="relative flex h-56 w-56 shrink-0 items-center justify-center md:h-64 md:w-64">
              <div className="absolute inset-0 rounded-full border border-cyan-300/10" />
              <div className="absolute inset-5 rounded-full border border-cyan-300/15" />
              <div className="absolute inset-10 rounded-full border border-dashed border-cyan-300/20" />

              <div className="absolute h-36 w-36 rounded-full bg-cyan-400/10 blur-2xl" />

              <div className="relative flex h-32 w-32 items-center justify-center rounded-[2rem] border border-cyan-300/25 bg-[#142b42]/90 shadow-[0_0_55px_rgba(34,211,238,0.12)] md:h-36 md:w-36">
                <Snowflake
                  size={76}
                  strokeWidth={1.1}
                  className="text-cyan-300"
                />
              </div>

              <span className="absolute right-0 top-5 rounded-lg border border-white/10 bg-[#0b1727] px-3 py-2 text-[9px] font-bold tracking-widest text-cyan-200">
                COOLING
              </span>

              <span className="absolute bottom-7 left-0 rounded-lg border border-white/10 bg-[#0b1727] px-3 py-2 text-[9px] font-bold tracking-widest text-slate-300">
                COMFORT
              </span>
            </div>
          </div>
        </section>

        {/* BUSINESS OVERVIEW */}
        <section className="space-y-4">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <div className="mb-2 text-[10px] font-bold tracking-[0.2em] text-cyan-300">
                PERFORMANCE
              </div>
              <h2 className="text-xl font-bold text-white md:text-2xl">
                Business overview
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                Financial performance from the last 30 days.
              </p>
            </div>

            <Link
              href="/reports"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-cyan-300 transition hover:text-cyan-200"
            >
              Full reports
              <ArrowUpRight size={16} />
            </Link>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              title="Revenue"
              value={money(revenue)}
              description="Sales in the last 30 days"
              icon={<ShoppingCart size={18} />}
              color="blue"
            />

            <StatCard
              title="Invoices"
              value={invoices.toLocaleString("en-BD")}
              description="Non-void invoices"
              icon={<ClipboardList size={18} />}
              color="cyan"
            />

            <StatCard
              title="Expenses"
              value={money(expenses)}
              description="Recorded business expenses"
              icon={<Boxes size={18} />}
              color="violet"
            />

            <StatCard
              title="Outstanding"
              value={money(outstanding)}
              description="Remaining customer payments"
              icon={<ArrowDownRight size={18} />}
              color="amber"
            />
          </div>
        </section>

        {/* SALES AND STOCK */}
        <section className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
          <div className="min-w-0 overflow-hidden rounded-2xl border border-white/10 bg-[#121b2d] p-4 md:p-5">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-white">Sales activity</h2>
                <p className="mt-1 text-xs text-slate-400">
                  Revenue trend over the last seven days
                </p>
              </div>

              <span className="rounded-lg border border-cyan-300/15 bg-cyan-300/[0.06] px-3 py-1.5 text-[10px] font-bold tracking-wider text-cyan-200">
                7 DAY OVERVIEW
              </span>
            </div>

            <SalesChart salesDays={salesDays} totalRevenue={revenue} />
          </div>

          {/* STOCK ALERTS */}
          <section className="overflow-hidden rounded-2xl border border-white/10 bg-[#121b2d]">
            <div className="flex items-center justify-between gap-3 border-b border-white/10 p-5">
              <div>
                <div className="flex items-center gap-2">
                  <div className="rounded-lg bg-orange-400/10 p-2 text-orange-300">
                    <AlertTriangle size={17} />
                  </div>
                  <h2 className="text-base font-bold text-white">
                    Stock alerts
                  </h2>
                </div>
                <p className="mt-2 text-xs text-slate-400">
                  Products that need attention
                </p>
              </div>

              <Link
                href="/inventory"
                className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-300 hover:text-cyan-200"
              >
                Inventory
                <ArrowUpRight size={14} />
              </Link>
            </div>

            <div className="p-5">
              {lowStockItems.length > 0 ? (
                <div className="space-y-4">
                  {lowStockItems.map((item) => (
                    <div key={item.id} className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#0b1120] text-cyan-300">
                        <Boxes size={17} />
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-white">
                          {item.name}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-500">
                          {item.sku || "No SKU"}
                        </p>
                      </div>

                      <span
                        className={`shrink-0 rounded-lg px-2.5 py-1.5 text-[10px] font-bold ${
                          item.stock === 0
                            ? "bg-red-400/10 text-red-300"
                            : "bg-orange-400/10 text-orange-300"
                        }`}
                      >
                        {item.stock === 0
                          ? "OUT OF STOCK"
                          : `${item.stock} LEFT`}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <div className="mb-3 rounded-2xl bg-emerald-400/10 p-3 text-emerald-300">
                    <CheckCircle2 size={25} />
                  </div>
                  <p className="text-sm font-semibold text-white">All clear!</p>
                  <p className="mt-1 text-xs text-slate-500">
                    No low-stock products need attention.
                  </p>
                </div>
              )}

              <div className="mt-5 flex items-center justify-between rounded-xl border border-white/10 bg-[#0b1120]/70 px-4 py-3">
                <span className="text-xs text-slate-400">
                  Active inventory items
                </span>
                <span className="text-sm font-bold text-white">
                  {activeItems.toLocaleString("en-BD")}
                </span>
              </div>
            </div>
          </section>
        </section>

        {/* RECENT INVOICES */}
        <section className="overflow-hidden rounded-2xl border border-white/10 bg-[#121b2d] p-4 md:p-5">
          <div className="mb-5 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-lg font-bold text-white">Recent invoices</h2>
              <p className="mt-1 text-xs text-slate-400">
                Your latest customer transactions
              </p>
            </div>

            <Link
              href="/invoices"
              className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-300 transition hover:text-cyan-200"
            >
              View all invoices
              <ArrowUpRight size={14} />
            </Link>
          </div>

          <RecentInvoices recentSales={recentSales} />
        </section>

        {/* QUICK ACTIONS */}
        <section className="space-y-4">
          <div>
            <div className="mb-2 text-[10px] font-bold tracking-[0.2em] text-cyan-300">
              WORKSPACE
            </div>
            <h2 className="text-xl font-bold text-white">Quick access</h2>
            <p className="mt-1 text-sm text-slate-400">
              Jump directly to your daily operations.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Link
              href="/pos"
              className="group flex items-center gap-4 rounded-2xl border border-white/10 bg-[#121b2d] p-4 transition hover:-translate-y-0.5 hover:border-cyan-300/30 hover:bg-[#17243a]"
            >
              <div className="rounded-xl bg-cyan-400/10 p-3 text-cyan-300">
                <ShoppingCart size={21} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-white">New sale</p>
                <p className="mt-1 text-xs text-slate-500">
                  Sell products and services
                </p>
              </div>
              <ArrowUpRight
                size={16}
                className="text-slate-500 transition group-hover:text-cyan-300"
              />
            </Link>

            <Link
              href="/inventory"
              className="group flex items-center gap-4 rounded-2xl border border-white/10 bg-[#121b2d] p-4 transition hover:-translate-y-0.5 hover:border-cyan-300/30 hover:bg-[#17243a]"
            >
              <div className="rounded-xl bg-blue-400/10 p-3 text-blue-300">
                <Boxes size={21} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-white">Inventory</p>
                <p className="mt-1 text-xs text-slate-500">
                  Products and stock levels
                </p>
              </div>
              <ArrowUpRight
                size={16}
                className="text-slate-500 transition group-hover:text-cyan-300"
              />
            </Link>

            <Link
              href="/customers"
              className="group flex items-center gap-4 rounded-2xl border border-white/10 bg-[#121b2d] p-4 transition hover:-translate-y-0.5 hover:border-cyan-300/30 hover:bg-[#17243a]"
            >
              <div className="rounded-xl bg-violet-400/10 p-3 text-violet-300">
                <ClipboardList size={21} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-white">Customers</p>
                <p className="mt-1 text-xs text-slate-500">
                  Customer information
                </p>
              </div>
              <ArrowUpRight
                size={16}
                className="text-slate-500 transition group-hover:text-cyan-300"
              />
            </Link>

            <Link
              href="/reports"
              className="group flex items-center gap-4 rounded-2xl border border-white/10 bg-[#121b2d] p-4 transition hover:-translate-y-0.5 hover:border-cyan-300/30 hover:bg-[#17243a]"
            >
              <div className="rounded-xl bg-emerald-400/10 p-3 text-emerald-300">
                <BriefcaseBusiness size={21} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-white">Reports</p>
                <p className="mt-1 text-xs text-slate-500">
                  Business performance
                </p>
              </div>
              <ArrowUpRight
                size={16}
                className="text-slate-500 transition group-hover:text-cyan-300"
              />
            </Link>
          </div>
        </section>

        {/* FOOTER */}
        <footer className="flex flex-col justify-between gap-2 border-t border-white/10 pt-5 text-xs text-slate-500 sm:flex-row">
          <p>
            AirDesk POS <span className="mx-1 text-cyan-400">·</span>
            HVAC Business Management
          </p>
          <p>
            Cooling <span className="mx-1 text-cyan-400">/</span>
            Comfort <span className="mx-1 text-cyan-400">/</span>
            Care
          </p>
        </footer>
      </div>
    </main>
  );
}
