import type { Metadata } from "next";
import type { ReactNode } from "react";
import { headers } from "next/headers";
import { Toaster } from "react-hot-toast";

import ToastProvider from "@/components/toast-provider";
import AppShell from "@/components/layout/app-shell";

import "react-toastify/dist/ReactToastify.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Mavellous Engineers | HVAC POS",
  description:
    "Manage HVAC sales, inventory, customers and service operations.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  const headersList = await headers();
  const pathname = headersList.get("x-pathname") || "";

  const isInvoicePrint = pathname.startsWith("/invoices/print");

  return (
    <html lang="en">
      <body>
        {/* Temporary: React Hot Toast until we migrate its usages */}
        <Toaster
          position="top-right"
          reverseOrder={false}
          gutter={8}
          toastOptions={{
            duration: 3500,
          }}
        />

        {/* Application Layout */}
        {isInvoicePrint ? (
          children
        ) : (
          <AppShell>{children}</AppShell>
        )}

        {/* Single React Toastify container */}
        <ToastProvider />
      </body>
    </html>
  );
}
