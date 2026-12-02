"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";

import Header from "./header";
import Sidebar from "./sidebar";
import MobileSidebar from "./mobile-sidebar";

const pageDescriptions: Record<string, string> = {
  "/": "Your business overview at a glance.",
  "/pos": "Create sales and process customer payments.",
  "/inventory": "Manage products, services and stock.",
  "/materials": "Manage raw materials, quantities and material costs.",
  "/customers": "Manage your customers and purchase history.",
  "/service-jobs": "Manage HVAC installation and repair jobs.",
  "/tasks": "Enter product sizes and print thermal size slips.",
  "/invoices": "Track and manage your sales invoices.",
  "/reports": "Review business performance and analytics.",
  "/settings": "Manage your business preferences.",
  "/employee-salary": "Manage employee salaries and payments.",
};

const pageTitles: Record<string, string> = {
  "/": "Dashboard",
  "/pos": "POS Checkout",
  "/inventory": "Inventory",
  "/materials": "Materials",
  "/customers": "Customers",
  "/service-jobs": "Service Jobs",
  "/tasks": "Tasks",
  "/invoices": "Invoices",
  "/reports": "Reports",
  "/settings": "Settings",
  "/employee-salary": "Employee Salary",
};

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  // Print pages should not use the dashboard layout.
  if (
    pathname.startsWith("/invoices/print") ||
    pathname.startsWith("/tasks/print")
  ) {
    return <>{children}</>;
  }

  const currentPath =
    Object.keys(pageTitles)
      .filter(
        (path) =>
          pathname === path ||
          (path !== "/" && pathname.startsWith(path + "/")),
      )
      .sort((a, b) => b.length - a.length)[0] ?? "/";

  const pageTitle = pageTitles[currentPath] ?? "Workspace";

  const pageDescription =
    pageDescriptions[currentPath] ?? "Manage your HVAC business.";

  return (
    <div className="app-shell">
      <Sidebar />

      <MobileSidebar open={mobileOpen} onClose={() => setMobileOpen(false)} />

      <main className="app-main">
        <Header
          title={pageTitle}
          description={pageDescription}
          onMenuClick={() => setMobileOpen(true)}
        />

        <div className="app-page-content">{children}</div>
      </main>
    </div>
  );
}
