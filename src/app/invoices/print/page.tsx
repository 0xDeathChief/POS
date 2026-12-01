import { Suspense } from "react";
import InvoicePrintClient from "./invoice-print-client";

export default function InvoicePrintPage() {
  return (
    <div className="invoice-print-route">
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-slate-950 text-white">
            Loading invoice...
          </div>
        }
      >
        <InvoicePrintClient />
      </Suspense>
    </div>
  );
}
