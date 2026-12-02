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
    <main className="dashboard-page">
      {/* PAGE INTRODUCTION */}
      <header className="dashboard-page-header">
        <div>
          <div className="section-kicker">
            <span className="app-status-dot" />
            MARVELLOUS ENGINEERS / BUSINESS OVERVIEW
          </div>

          <h1 className="dashboard-title">
            Dashboard<span>.</span>
          </h1>

          <p className="dashboard-description">
            Your HVAC business performance at a glance.
          </p>
        </div>

        <div className="dashboard-header-actions">
          <div className="dashboard-date">
            <CalendarDays size={16} />
            <span>Last 30 days</span>
          </div>

          <Link href="/pos" className="button-primary">
            <Plus size={17} />
            New sale
          </Link>
        </div>
      </header>

      {/* DATABASE STATUS */}
      <div
        className={`dashboard-connection ${
          connected ? "connection-online" : "connection-offline"
        }`}
      >
        <div className="dashboard-connection-info">
          {connected ? <CheckCircle2 size={19} /> : <AlertTriangle size={19} />}

          <div>
            <strong>
              {connected
                ? "Database connection active"
                : "MySQL connection is not ready"}
            </strong>

            <p>
              {connected
                ? "Your dashboard data is connected and up to date."
                : "Check DATABASE_URL and your database configuration."}
            </p>
          </div>
        </div>

        <span className="dashboard-connection-badge">
          {connected ? "ONLINE" : "OFFLINE"}
        </span>
      </div>

      {/* WELCOME HERO */}
      <section className="dashboard-welcome glass-panel">
        <div className="welcome-copy">
          <span className="welcome-label">
            <Snowflake size={14} />
            YOUR HVAC CONTROL ROOM
          </span>

          <h2>
            Keep your business
            <br />
            <em>running smoothly.</em>
          </h2>

          <p>
            Manage sales, monitor inventory and stay on top of your service
            operations — all from one place.
          </p>

          <div className="welcome-actions">
            <Link href="/pos" className="button-primary">
              <ShoppingCart size={17} />
              Create a sale
              <ArrowRight size={16} />
            </Link>

            <Link href="/reports" className="button-secondary">
              View reports
              <ExternalLink size={15} />
            </Link>
          </div>
        </div>

        <div className="welcome-visual">
          <div className="welcome-orbit orbit-one" />
          <div className="welcome-orbit orbit-two" />

          <div className="welcome-snowflake">
            <Snowflake size={76} strokeWidth={1.1} />
          </div>

          <span className="welcome-tag welcome-tag-top">COOLING</span>
          <span className="welcome-tag welcome-tag-bottom">COMFORT</span>
        </div>
      </section>

      {/* BUSINESS OVERVIEW */}
      <section className="dashboard-section">
        <div className="dashboard-section-heading">
          <div>
            <span className="section-kicker">PERFORMANCE</span>
            <h2>Business overview</h2>
            <p>Financial performance from the last 30 days.</p>
          </div>

          <Link href="/reports" className="dashboard-text-link">
            Full reports
            <ArrowUpRight size={16} />
          </Link>
        </div>

        <div className="metric-grid">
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
      <section className="dashboard-main-grid">
        {/* SALES CHART */}
        <div className="dashboard-panel glass-panel">
          <SalesChart salesDays={salesDays} totalRevenue={revenue} />
        </div>

        {/* STOCK ALERTS */}
        <section className="dashboard-panel glass-panel">
          <div className="panel-heading">
            <div className="stock-heading">
              <div className="stock-heading-icon">
                <AlertTriangle size={17} />
              </div>

              <div>
                <h3>Stock alerts</h3>
                <p>Products that need attention</p>
              </div>
            </div>

            <Link href="/inventory" className="dashboard-text-link">
              Inventory
              <ArrowUpRight size={14} />
            </Link>
          </div>

          {lowStockItems.length > 0 ? (
            <div className="stock-list">
              {lowStockItems.map((item) => (
                <div key={item.id} className="stock-item">
                  <div className="stock-item-icon">
                    <Boxes size={17} />
                  </div>

                  <div className="stock-item-copy">
                    <strong>{item.name}</strong>
                    <small>{item.sku || "No SKU"}</small>
                  </div>

                  <span
                    className={`stock-count ${
                      item.stock === 0 ? "out" : "low"
                    }`}
                  >
                    {item.stock === 0 ? "OUT OF STOCK" : `${item.stock} LEFT`}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="panel-empty">
              <CheckCircle2 size={27} />
              <strong>All clear!</strong>
              <span>No low-stock products need attention.</span>
            </div>
          )}

          <div className="stock-summary">
            <span>Active inventory items</span>
            <strong>{activeItems.toLocaleString("en-BD")}</strong>
          </div>
        </section>
      </section>

      {/* RECENT INVOICES */}
      <section className="dashboard-panel glass-panel">
        <RecentInvoices recentSales={recentSales} />
      </section>

      {/* QUICK ACCESS */}
      <section className="dashboard-section">
        <div className="dashboard-section-heading">
          <div>
            <span className="section-kicker">WORKSPACE</span>
            <h2>Quick access</h2>
            <p>Jump directly to your daily operations.</p>
          </div>
        </div>

        <div className="quick-action-grid">
          <Link href="/pos" className="quick-action-card">
            <span className="quick-action-icon">
              <ShoppingCart size={21} />
            </span>

            <span>
              <strong>New sale</strong>
              <small>Sell products and services</small>
            </span>

            <ArrowUpRight size={16} />
          </Link>

          <Link href="/inventory" className="quick-action-card">
            <span className="quick-action-icon">
              <Boxes size={21} />
            </span>

            <span>
              <strong>Inventory</strong>
              <small>Products and stock levels</small>
            </span>

            <ArrowUpRight size={16} />
          </Link>

          <Link href="/customers" className="quick-action-card">
            <span className="quick-action-icon violet">
              <ClipboardList size={21} />
            </span>

            <span>
              <strong>Customers</strong>
              <small>Customer information</small>
            </span>

            <ArrowUpRight size={16} />
          </Link>

          <Link href="/reports" className="quick-action-card">
            <span className="quick-action-icon">
              <BriefcaseBusiness size={21} />
            </span>

            <span>
              <strong>Reports</strong>
              <small>Business performance</small>
            </span>

            <ArrowUpRight size={16} />
          </Link>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="dashboard-footer">
        <p>
          Marvellous Engineers <span>·</span> HVAC Business Management
        </p>

        <p>
          Cooling <span>/</span> Comfort <span>/</span> Care
        </p>
      </footer>
    </main>
  );
}
