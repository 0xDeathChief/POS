import Link from "next/link";
import { Home, ArrowLeft, AlertTriangle } from "lucide-react";

export default function NotFound() {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#080f1e] px-6 text-white">
      {/* Background glow */}
      <div className="absolute left-1/2 top-1/2 h-[500px] w-[500px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-cyan-500/10 blur-[130px]" />

      <div className="relative w-full max-w-xl rounded-3xl border border-white/10 bg-white/[0.04] p-10 text-center shadow-2xl backdrop-blur-xl sm:p-16">
        {/* Icon */}
        <div className="mx-auto mb-7 flex h-16 w-16 items-center justify-center rounded-2xl border border-cyan-400/20 bg-cyan-400/10">
          <AlertTriangle size={30} className="text-cyan-400" />
        </div>

        {/* Brand */}
        <p className="mb-3 text-sm font-semibold uppercase tracking-[0.3em] text-cyan-400">
          AirDesk POS
        </p>

        {/* Error Code */}
        <h1 className="text-8xl font-black tracking-tight sm:text-9xl">404</h1>

        {/* Message */}
        <h2 className="mt-5 text-2xl font-bold sm:text-3xl">Page Not Found</h2>

        <p className="mx-auto mt-4 max-w-sm text-sm leading-7 text-slate-400">
          Sorry, the page you are looking for doesn't exist or may have been
          moved. Let's get you back to your dashboard.
        </p>

        {/* Dashboard Button */}
        <Link
          href="/"
          className="mt-9 inline-flex items-center gap-3 rounded-xl bg-cyan-500 px-7 py-3.5 font-semibold text-[#07111f] transition hover:bg-cyan-400 hover:shadow-lg hover:shadow-cyan-500/20"
        >
          <Home size={18} />
          Back to Dashboard
        </Link>

        {/* Go Back Link */}
        <div className="mt-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm text-slate-400 transition hover:text-white"
          >
            <ArrowLeft size={15} />
            Go Back
          </Link>
        </div>
      </div>
    </main>
  );
}
