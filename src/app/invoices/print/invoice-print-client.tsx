"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import InvoicePrint, {
  type Invoice,
  invoiceBackgrounds,
} from "@/components/invoices/invoice-print";
import "./invoice-print.css";

export default function InvoicePrintClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const invoiceNo = searchParams.get("invoiceNo");

  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selectedBackground, setSelectedBackground] = useState(
    invoiceBackgrounds[0].src,
  );

  // Load saved invoice background from MySQL
  useEffect(() => {
    async function loadBackground() {
      try {
        const response = await fetch("/api/settings/invoice-letterhead", {
          cache: "no-store",
        });

        if (!response.ok) {
          throw new Error("Could not load invoice background.");
        }

        const data = await response.json();

        if (data.backgroundUrl) {
          setSelectedBackground(data.backgroundUrl);
        }
      } catch (error) {
        console.error("Invoice background loading error:", error);
      }
    }

    loadBackground();
  }, []);

  // Load invoice information
  useEffect(() => {
    async function loadInvoice() {
      if (!invoiceNo) {
        setError("Invoice number is missing.");
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError("");

        const response = await fetch(
          `/api/invoices?invoiceNo=${encodeURIComponent(invoiceNo)}`,
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Could not load invoice.");
        }

        if (!data.invoice) {
          throw new Error("Invoice not found.");
        }

        setInvoice(data.invoice as Invoice);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Something went wrong.");
      } finally {
        setLoading(false);
      }
    }

    loadInvoice();
  }, [invoiceNo]);

  if (loading) {
    return <div className="invoice-message">Loading invoice...</div>;
  }

  if (error || !invoice) {
    return (
      <div className="invoice-message invoice-error">
        {error || "Invoice not found."}
      </div>
    );
  }

  return (
    <InvoicePrint
      invoice={invoice}
      selectedBackground={selectedBackground}
      onBackgroundChange={setSelectedBackground}
      onBack={() => router.push("/invoices")}
      onPrint={() => window.print()}
    />
  );
}
