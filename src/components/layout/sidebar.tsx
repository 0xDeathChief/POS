"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Boxes,
  Users,
  ContactRound,
  Wrench,
  Ruler,
  Receipt,
  BarChart3,
  CalendarCheck,
  Settings,
  Snowflake,
  Wallet,
  X,
} from "lucide-react";

import type { LucideIcon } from "lucide-react";

type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
};

const navItems: NavItem[] = [
  { label: "Dashboard", href: "/", icon: LayoutDashboard },
  { label: "POS Checkout", href: "/pos", icon: ShoppingCart },
  { label: "Inventory", href: "/inventory", icon: Package },
  { label: "Materials", href: "/materials", icon: Boxes },
  { label: "Customers", href: "/customers", icon: Users },
  { label: "Employees", href: "/employees", icon: ContactRound },
  { label: "Attendance", href: "/attendance", icon: CalendarCheck },
  { label: "Service Jobs", href: "/service-jobs", icon: Wrench },
  { label: "Tasks", href: "/tasks", icon: Ruler },
  { label: "Salary Management", href: "/employee-salary", icon: Wallet },
  { label: "Invoices", href: "/invoices", icon: Receipt },
  { label: "Reports", href: "/reports", icon: BarChart3 },
  { label: "Settings", href: "/settings", icon: Settings },
];

type SidebarProps = {
  mobileOpen?: boolean;
  onClose?: () => void;
  mounted?: boolean;
};

export default function Sidebar({
  mobileOpen = false,
  onClose,
  mounted = true,
}: SidebarProps) {
  const pathname = usePathname();

  // Avoid active-link mismatch during server/client hydration.
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  return (
    <aside className={`app-sidebar ${mobileOpen ? "app-sidebar-open" : ""}`}>
      <div className="app-brand">
        <div className="app-brand-icon">
          <Snowflake size={25} />
        </div>

        <div className="app-brand-text">
          <h3>Marvellous Engineers</h3>
          <span>HVAC BUSINESS SUITE</span>
        </div>

        <button
          className="app-mobile-close"
          onClick={onClose}
          aria-label="Close menu"
          type="button"
        >
          <X size={20} />
        </button>
      </div>

      <div className="app-nav-section">
        <span className="app-nav-label">WORKSPACE</span>

        <nav className="app-navigation">
          {navItems.map((item) => {
            const Icon = item.icon;

            const active =
              isMounted &&
              mounted &&
              (pathname === item.href ||
                (item.href !== "/" && pathname.startsWith(item.href + "/")));

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                className={`app-nav-link ${active ? "app-nav-active" : ""}`}
              >
                <Icon size={19} />

                <span>{item.label}</span>

                {active && <span className="app-nav-indicator" />}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="app-sidebar-footer">
        <div className="app-sidebar-status">
          <span className="app-status-dot" />

          <div>
            <strong>Local Workspace</strong>
            <small>AirDesk POS</small>
          </div>
        </div>

        <div className="app-sidebar-version">VERSION 0.1.0</div>
      </div>
    </aside>
  );
}
