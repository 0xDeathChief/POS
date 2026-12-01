"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  Building2,
  Phone,
  Mail,
  MapPin,
  Globe,
  Save,
  Loader2,
  ArrowLeft,
  ShieldCheck,
  RefreshCw,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { toast } from "react-toastify";

type BusinessProfile = {
  businessName: string;
  phone: string;
  email: string;
  address: string;
  website: string;
};

const initialProfile: BusinessProfile = {
  businessName: "",
  phone: "",
  email: "",
  address: "",
  website: "",
};

const fields: {
  label: string;
  name: keyof BusinessProfile;
  placeholder: string;
  type: string;
  icon: typeof Building2;
  required?: boolean;
  description: string;
}[] = [
  {
    label: "Business Name",
    name: "businessName",
    placeholder: "Enter your company name",
    type: "text",
    icon: Building2,
    required: true,
    description: "Your official company or business name.",
  },
  {
    label: "Phone Number",
    name: "phone",
    placeholder: "+880 1XXXXXXXXX",
    type: "tel",
    icon: Phone,
    description: "Your official business contact number.",
  },
  {
    label: "Email Address",
    name: "email",
    placeholder: "company@example.com",
    type: "email",
    icon: Mail,
    description: "Your business email address.",
  },
  {
    label: "Website",
    name: "website",
    placeholder: "https://example.com",
    type: "url",
    icon: Globe,
    description: "Your company's website.",
  },
];

export default function BusinessProfilePage() {
  const [profile, setProfile] = useState<BusinessProfile>(initialProfile);

  const [savedProfile, setSavedProfile] =
    useState<BusinessProfile>(initialProfile);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showPhone, setShowPhone] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const isDirty = JSON.stringify(profile) !== JSON.stringify(savedProfile);

  // Load business profile
  useEffect(() => {
    let cancelled = false;

    async function loadProfile() {
      setLoading(true);
      setLoadError("");

      try {
        const response = await fetch("/api/settings/business", {
          cache: "no-store",
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Failed to load business profile.");
        }

        const loadedProfile: BusinessProfile = {
          ...initialProfile,
          ...data.profile,
        };

        if (!cancelled) {
          setProfile(loadedProfile);
          setSavedProfile(loadedProfile);
        }
      } catch (error) {
        if (!cancelled) {
          const message =
            error instanceof Error
              ? error.message
              : "Could not load business profile.";

          setLoadError(message);
          toast.error(message);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadProfile();

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  // Handle input changes
  function handleChange(field: keyof BusinessProfile, value: string) {
    setProfile((current) => ({
      ...current,
      [field]: value,
    }));
  }

  // Save business profile
  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!profile.businessName.trim()) {
      toast.error("Business name is required.");
      return;
    }

    setSaving(true);

    try {
      const updatedData = {
        ...profile,
        businessName: profile.businessName.trim(),
      };

      const response = await fetch("/api/settings/business", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(updatedData),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to save business profile.");
      }

      const updatedProfile: BusinessProfile = {
        ...initialProfile,
        ...data.profile,
      };

      setProfile(updatedProfile);
      setSavedProfile(updatedProfile);

      toast.success("Business profile saved successfully.");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Could not save business profile.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="relative space-y-7 pb-10">
      {/* Background glow */}
      <div className="pointer-events-none absolute -right-10 -top-10 -z-10 size-72 rounded-full bg-blue-600/[0.08] blur-[100px]" />

      {/* Header */}
      <div>
        <Link
          href="/settings"
          className="mb-6 inline-flex items-center gap-2 text-sm text-slate-400 transition hover:text-cyan-400"
        >
          <ArrowLeft size={16} />
          Back to Settings
        </Link>

        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <div className="mb-3 flex items-center gap-2">
              <Building2 size={17} className="text-cyan-400" />
              <p className="text-xs font-bold uppercase tracking-[3px] text-cyan-400">
                Company Configuration
              </p>
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              Business Profile
              <span className="text-blue-500">.</span>
            </h1>

            <p className="mt-2 text-sm text-slate-400">
              Manage your company identity and official contact information.
            </p>
          </div>

          {!loading && !loadError && (
            <div
              className={`flex w-fit items-center gap-2 rounded-xl border px-3 py-2 ${
                isDirty
                  ? "border-amber-400/20 bg-amber-400/[0.07] text-amber-400"
                  : "border-emerald-400/20 bg-emerald-400/[0.07] text-emerald-400"
              }`}
            >
              {isDirty ? <AlertCircle size={15} /> : <CheckCircle2 size={15} />}

              <span className="text-xs font-semibold">
                {isDirty ? "Unsaved changes" : "All changes saved"}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Information banner */}
      <div className="flex items-start gap-4 rounded-2xl border border-blue-400/20 bg-gradient-to-r from-blue-500/[0.12] to-cyan-500/[0.04] p-5">
        <div className="grid size-11 shrink-0 place-items-center rounded-xl border border-blue-400/20 bg-blue-500/10 text-cyan-300">
          <ShieldCheck size={23} />
        </div>

        <div>
          <h2 className="text-sm font-bold text-white">
            Your business identity
          </h2>
          <p className="mt-1 text-xs leading-6 text-slate-400">
            Keep your company details accurate. These details can be displayed
            on invoices and business documents.
          </p>
        </div>
      </div>

      {/* Loading */}
      {loading && (
        <div className="flex min-h-[350px] items-center justify-center rounded-2xl border border-slate-800 bg-[#111c2e]">
          <div className="text-center">
            <Loader2 size={30} className="mx-auto animate-spin text-cyan-400" />
            <p className="mt-4 text-sm text-slate-400">
              Loading business profile...
            </p>
          </div>
        </div>
      )}

      {/* Error */}
      {!loading && loadError && (
        <div className="rounded-2xl border border-red-500/20 bg-red-500/[0.05] p-8 text-center">
          <AlertCircle size={32} className="mx-auto text-red-400" />

          <h2 className="mt-4 font-bold text-white">
            Could not load your profile
          </h2>

          <p className="mt-2 text-sm text-slate-400">{loadError}</p>

          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500"
          >
            <RefreshCw size={16} />
            Try Again
          </button>
        </div>
      )}

      {/* Main content */}
      {!loading && !loadError && (
        <form onSubmit={handleSave}>
          <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
            {/* Business form */}
            <div className="overflow-hidden rounded-2xl border border-slate-700/70 bg-gradient-to-br from-[#172337] to-[#101827]">
              <div className="border-b border-slate-700/70 px-6 py-5">
                <div className="flex items-center gap-3">
                  <div className="grid size-10 place-items-center rounded-xl bg-blue-500/10 text-blue-400">
                    <Building2 size={20} />
                  </div>

                  <div>
                    <h2 className="font-bold text-white">
                      Company Information
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      Update your official business details.
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-6 p-6">
                {/* Input fields */}
                <div className="grid gap-6 sm:grid-cols-2">
                  {fields.map((item) => {
                    const Icon = item.icon;
                    const isPhone = item.name === "phone";

                    return (
                      <div key={item.name}>
                        <label
                          htmlFor={item.name}
                          className="mb-2 block text-sm font-semibold text-slate-300"
                        >
                          {item.label}

                          {item.required && (
                            <span className="ml-1 text-red-400">*</span>
                          )}
                        </label>

                        <div className="flex items-center rounded-xl border border-slate-700 bg-[#0b1120]/80 transition focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/10">
                          <div className="pl-4 text-slate-500">
                            <Icon size={18} />
                          </div>

                          <input
                            id={item.name}
                            name={item.name}
                            type={
                              isPhone && !showPhone ? "password" : item.type
                            }
                            required={item.required}
                            value={profile[item.name] ?? ""}
                            onChange={(event) =>
                              handleChange(item.name, event.currentTarget.value)
                            }
                            placeholder={item.placeholder}
                            autoComplete={
                              isPhone
                                ? "tel"
                                : item.name === "email"
                                  ? "email"
                                  : "off"
                            }
                            className="w-full min-w-0 bg-transparent px-3 py-3.5 text-sm text-white caret-cyan-400 outline-none placeholder:text-slate-600"
                          />

                          {/* Phone visibility toggle */}
                          {isPhone && (
                            <button
                              type="button"
                              onClick={() =>
                                setShowPhone((current) => !current)
                              }
                              className="mr-3 shrink-0 text-slate-400 transition hover:text-cyan-400"
                              aria-label={
                                showPhone
                                  ? "Hide phone number"
                                  : "Show phone number"
                              }
                              title={
                                showPhone
                                  ? "Hide phone number"
                                  : "Show phone number"
                              }
                            >
                              {showPhone ? (
                                <Eye size={19} />
                              ) : (
                                <EyeOff size={19} />
                              )}
                            </button>
                          )}
                        </div>

                        <p className="mt-2 text-[11px] leading-5 text-slate-500">
                          {item.description}
                        </p>
                      </div>
                    );
                  })}
                </div>

                {/* Address */}
                <div>
                  <label
                    htmlFor="address"
                    className="mb-2 block text-sm font-semibold text-slate-300"
                  >
                    Business Address
                  </label>

                  <div className="flex items-start rounded-xl border border-slate-700 bg-[#0b1120]/80 transition focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/10">
                    <div className="pl-4 pt-4 text-slate-500">
                      <MapPin size={18} />
                    </div>

                    <textarea
                      id="address"
                      name="address"
                      value={profile.address ?? ""}
                      onChange={(event) =>
                        handleChange("address", event.currentTarget.value)
                      }
                      placeholder="Enter your complete business address..."
                      rows={4}
                      className="w-full resize-y bg-transparent px-3 py-3.5 text-sm text-white caret-cyan-400 outline-none placeholder:text-slate-600"
                    />
                  </div>

                  <p className="mt-2 text-[11px] text-slate-500">
                    Include building, road, area, city and postal code.
                  </p>
                </div>
              </div>

              {/* Save footer */}
              <div className="flex flex-col justify-between gap-4 border-t border-slate-700/70 bg-[#0b1423]/70 px-6 py-5 sm:flex-row sm:items-center">
                <p className="text-xs text-slate-500">
                  <span className="text-red-400">*</span> Required field
                </p>

                <button
                  type="submit"
                  disabled={saving || !isDirty}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-blue-500 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/20 transition hover:from-blue-500 hover:to-cyan-500 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
                >
                  {saving ? (
                    <Loader2 size={17} className="animate-spin" />
                  ) : (
                    <Save size={17} />
                  )}

                  {saving ? "Saving Profile..." : "Save Changes"}
                </button>
              </div>
            </div>

            {/* Live Preview */}
            <div className="h-fit overflow-hidden rounded-2xl border border-slate-700/70 bg-gradient-to-br from-[#172337] to-[#101827]">
              <div className="border-b border-slate-700/70 px-5 py-5">
                <div className="flex items-center gap-2">
                  <Eye size={17} className="text-cyan-400" />
                  <h2 className="font-bold text-white">Live Preview</h2>
                </div>

                <p className="mt-1 text-xs text-slate-500">
                  Preview your business information.
                </p>
              </div>

              <div className="p-5">
                <div className="rounded-xl border border-blue-400/20 bg-gradient-to-br from-blue-500/10 to-cyan-500/[0.03] p-5">
                  <div className="grid size-12 place-items-center rounded-xl border border-blue-400/20 bg-blue-500/15 text-cyan-300">
                    <Building2 size={25} />
                  </div>

                  <h3 className="mt-4 break-words text-lg font-extrabold text-white">
                    {profile.businessName.trim() || "Your Business Name"}
                  </h3>

                  <p className="mt-1 text-[10px] font-bold uppercase tracking-[2px] text-cyan-400">
                    Business Profile
                  </p>
                </div>

                <div className="mt-5 space-y-4">
                  <p className="text-[10px] font-bold uppercase tracking-[2px] text-slate-500">
                    Contact Information
                  </p>

                  {/* Phone */}
                  <div className="flex items-start gap-3">
                    <Phone
                      size={16}
                      className="mt-0.5 shrink-0 text-blue-400"
                    />

                    <span className="break-all text-sm text-slate-300">
                      {profile.phone || "Phone number not added"}
                    </span>
                  </div>

                  {/* Email */}
                  <div className="flex items-start gap-3">
                    <Mail size={16} className="mt-0.5 shrink-0 text-blue-400" />

                    <span className="break-all text-sm text-slate-300">
                      {profile.email || "Email not added"}
                    </span>
                  </div>

                  {/* Website */}
                  <div className="flex items-start gap-3">
                    <Globe
                      size={16}
                      className="mt-0.5 shrink-0 text-blue-400"
                    />

                    <span className="break-all text-sm text-slate-300">
                      {profile.website || "Website not added"}
                    </span>
                  </div>

                  {/* Address */}
                  <div className="flex items-start gap-3">
                    <MapPin
                      size={16}
                      className="mt-0.5 shrink-0 text-blue-400"
                    />

                    <span className="whitespace-pre-line break-words text-sm leading-6 text-slate-300">
                      {profile.address || "Business address not added"}
                    </span>
                  </div>
                </div>

                <div className="mt-6 rounded-xl border border-slate-700/70 bg-[#0b1120]/60 p-3">
                  <div className="flex items-center gap-2">
                    <ShieldCheck size={15} className="text-emerald-400" />

                    <span className="text-[11px] font-semibold text-slate-400">
                      Business information preview
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
