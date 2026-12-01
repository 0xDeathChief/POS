
import Link from "next/link";
import {
  Building2,
  FileText,
  ChevronRight,
  ShieldCheck,
  Settings2,
  SlidersHorizontal,
  ArrowUpRight,
  Sparkles,
} from "lucide-react";

const settingGroups = [
  {
    title: "Business Profile",
    description:
      "Manage your company name, business information, address and contact details.",
    icon: Building2,
    href: "/settings/business",
    label: "Company",
    number: "01",
  },
  {
    title: "Invoice Settings",
    description:
      "Customize your invoice letterhead, branding, document design and print layout.",
    icon: FileText,
    href: "/settings/invoice-template",
    label: "Billing",
    number: "02",
  },
];

export default function SettingsPage() {
  return (
    <div className="relative space-y-8 pb-8">
      {/* Background glow */}
      <div className="pointer-events-none absolute -right-10 -top-10 -z-10 size-72 rounded-full bg-blue-600/[0.08] blur-[100px]" />

      {/* Page heading */}
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <div className="mb-3 flex items-center gap-2">
            <div className="h-1.5 w-1.5 rounded-full bg-cyan-400 shadow-[0_0_10px_#22d3ee]" />
            <p className="text-xs font-bold uppercase tracking-[3px] text-cyan-400">
              Workspace Configuration
            </p>
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Settings
            <span className="text-blue-500">.</span>
          </h1>

          <p className="mt-2 max-w-xl text-sm leading-6 text-slate-400">
            Manage your AirDesk business identity, invoice preferences and
            application configuration.
          </p>
        </div>

        <div className="flex w-fit items-center gap-2 rounded-xl border border-slate-700/70 bg-slate-900/60 px-4 py-2.5">
          <SlidersHorizontal size={16} className="text-blue-400" />
          <span className="text-xs font-semibold text-slate-300">
            System Preferences
          </span>
        </div>
      </div>

      {/* Configuration banner */}
      <div className="relative overflow-hidden rounded-2xl border border-blue-400/20 bg-gradient-to-br from-[#142c50] via-[#101f38] to-[#101827] p-6 sm:p-7">
        <div className="pointer-events-none absolute -right-10 -top-20 size-64 rounded-full bg-blue-500/15 blur-[80px]" />
        <div className="pointer-events-none absolute -bottom-24 right-1/3 size-48 rounded-full bg-cyan-400/[0.08] blur-[70px]" />

        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <div className="grid size-14 shrink-0 place-items-center rounded-2xl border border-blue-400/20 bg-blue-400/10 text-cyan-300 shadow-lg shadow-blue-950/30">
              <ShieldCheck size={27} />
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold text-white sm:text-xl">
                  System Configuration
                </h2>
                <span className="rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-emerald-400">
                  Control Center
                </span>
              </div>

              <p className="mt-1.5 max-w-lg text-sm leading-6 text-slate-400">
                Your business settings are organized in one place. Update
                your company profile and control how your invoices look.
              </p>
            </div>
          </div>

          <div className="hidden shrink-0 sm:block">
            <Settings2 size={48} className="text-blue-300/20" />
          </div>
        </div>
      </div>

      {/* Section heading */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles size={15} className="text-cyan-400" />
            <h2 className="text-base font-bold text-white">
              Configuration Modules
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Select a module to manage its settings.
          </p>
        </div>

        <span className="rounded-lg border border-slate-700/70 bg-slate-900/60 px-3 py-1.5 text-[10px] font-bold text-slate-400">
          {settingGroups.length.toString().padStart(2, "0")} MODULES
        </span>
      </div>

      {/* Settings cards */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {settingGroups.map((setting) => {
          const Icon = setting.icon;

          return (
            <Link
              key={setting.title}
              href={setting.href}
              className="group relative overflow-hidden rounded-2xl border border-slate-700/70 bg-gradient-to-br from-[#172337] to-[#101827] p-6 transition-all duration-300 hover:-translate-y-1 hover:border-blue-400/40 hover:shadow-xl hover:shadow-blue-950/30"
            >
              {/* Hover glow */}
              <div className="pointer-events-none absolute -right-16 -top-16 size-48 rounded-full bg-blue-500/0 blur-[65px] transition duration-500 group-hover:bg-blue-500/15" />

              <div className="relative">
                <div className="flex items-start justify-between">
                  <div className="grid size-14 place-items-center rounded-2xl border border-blue-400/20 bg-gradient-to-br from-blue-500/20 to-cyan-500/5 text-cyan-300 shadow-inner shadow-blue-400/5 transition group-hover:border-cyan-400/40 group-hover:text-cyan-200">
                    <Icon size={25} />
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="rounded-lg border border-slate-700/80 bg-slate-900/70 px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      {setting.label}
                    </span>
                    <span className="text-xs font-bold tabular-nums text-slate-600">
                      {setting.number}
                    </span>
                  </div>
                </div>

                <h3 className="mt-7 text-xl font-bold text-white transition group-hover:text-cyan-300">
                  {setting.title}
                </h3>

                <p className="mt-2 min-h-12 max-w-md text-sm leading-6 text-slate-400">
                  {setting.description}
                </p>

                <div className="mt-6 flex items-center justify-between border-t border-slate-700/70 pt-5">
                  <span className="text-xs font-bold text-blue-400 transition group-hover:text-cyan-300">
                    Manage settings
                  </span>

                  <div className="grid size-9 place-items-center rounded-xl border border-slate-700 bg-slate-800/70 text-slate-400 transition group-hover:border-blue-400/30 group-hover:bg-blue-500/15 group-hover:text-cyan-300">
                    <ArrowUpRight size={17} />
                  </div>
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Bottom information */}
      <div className="flex flex-col gap-2 rounded-xl border border-slate-800 bg-[#101827]/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <ShieldCheck size={15} className="text-emerald-400" />
          <p className="text-xs font-medium text-slate-400">
            Your configuration is managed within AirDesk POS.
          </p>
        </div>

        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-600">
          AirDesk · Business Management
        </p>
      </div>
    </div>
  );
}
