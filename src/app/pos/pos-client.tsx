"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  Plus,
  Minus,
  Trash2,
  ShoppingCart,
  Package,
  Wrench,
  UserRound,
  CircleAlert,
  Ruler,
  Boxes,
  Receipt,
  CreditCard,
  Wallet,
  X,
  CheckCircle2,
  ArrowRight,
  ShoppingBag,
  Sparkles,
  Tag,
  ChevronDown,
  RotateCcw,
  ClipboardList,
} from "lucide-react";

type Item = {
  id: number;
  name: string;
  sku: string | null;
  itemType: "PRODUCT" | "SERVICE";
  category: string;
  price: number;
  rate: number;
  unit: string;
  widthInch: number | null;
  heightInch: number | null;
  areaSqInch: number | null;
  stock: number;
};

type Customer = {
  id: number;
  name: string;
  phone: string | null;
};

type CartItem = {
  item: Item;
  quantity: number;
};

type RecipientDetails = {
  designation: string;
  company: string;
  addressLine1: string;
  site: string;
  addressLine2: string;
  subject: string;
};

type PosClientProps = {
  items: Item[];
  customers: Customer[];
};

const recipientFields: {
  key: keyof RecipientDetails;
  label: string;
  placeholder: string;
}[] = [
  {
    key: "designation",
    label: "Designation",
    placeholder: "The Managing Director",
  },
  { key: "company", label: "Company Name", placeholder: "Techno HVAC Ltd" },
  {
    key: "addressLine1",
    label: "Address Line 1",
    placeholder: "House No. 77, Road No. 04",
  },
  { key: "site", label: "Site", placeholder: "Project site name" },
  {
    key: "addressLine2",
    label: "Address Line 2",
    placeholder: "Block-C, Banani, Dhaka",
  },
  {
    key: "subject",
    label: "Subject",
    placeholder: "Supply and installation of HVAC equipment",
  },
];

const money = (amount: number) =>
  `৳${amount.toLocaleString("en-BD", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

function getSaleStock(item: Item) {
  return item.unit.toLowerCase() === "pair"
    ? Math.floor(item.stock / 2)
    : item.stock;
}

function isAreaPriced(item: Item) {
  const unit = item.unit.toLowerCase();
  return unit === "sq.inch" || unit === "sq.ft";
}

function getArea(item: Item) {
  if (item.areaSqInch === null) return 0;
  return item.unit.toLowerCase() === "sq.ft"
    ? item.areaSqInch / 144
    : item.areaSqInch;
}

function getAreaUnit(item: Item) {
  return item.unit.toLowerCase() === "sq.ft" ? "sq.ft" : "sq.inch";
}

export default function PosClient({ items, customers }: PosClientProps) {
  const router = useRouter();

  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState<"ALL" | "PRODUCT" | "SERVICE">(
    "ALL",
  );
  const [cart, setCart] = useState<CartItem[]>([]);
  const [customerId, setCustomerId] = useState("");
  const [recipient, setRecipient] = useState<RecipientDetails>({
    designation: "",
    company: "",
    addressLine1: "",
    site: "",
    addressLine2: "",
    subject: "",
  });
  const [discount, setDiscount] = useState("0");
  const [paid, setPaid] = useState("0");
  const [error, setError] = useState("");
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [showRecipient, setShowRecipient] = useState(false);

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();

    return items.filter((item) => {
      const matchesSearch =
        item.name.toLowerCase().includes(query) ||
        (item.sku ?? "").toLowerCase().includes(query) ||
        item.category.toLowerCase().includes(query);

      return (
        matchesSearch && (activeTab === "ALL" || item.itemType === activeTab)
      );
    });
  }, [items, search, activeTab]);

  const subtotal = cart.reduce(
    (sum, line) => sum + line.item.price * line.quantity,
    0,
  );

  const discountValue = Math.min(subtotal, Math.max(0, Number(discount) || 0));
  const total = Math.max(0, subtotal - discountValue);
  const paidValue = Math.min(total, Math.max(0, Number(paid) || 0));
  const due = Math.max(0, total - paidValue);
  const totalQuantity = cart.reduce((sum, line) => sum + line.quantity, 0);

  const productCount = items.filter(
    (item) => item.itemType === "PRODUCT",
  ).length;
  const serviceCount = items.filter(
    (item) => item.itemType === "SERVICE",
  ).length;

  function addToCart(item: Item) {
    setError("");

    const availableQuantity = getSaleStock(item);

    if (item.itemType === "PRODUCT" && availableQuantity <= 0) {
      setError(
        item.unit.toLowerCase() === "pair"
          ? `${item.name} does not have enough pieces for one pair.`
          : `${item.name} is out of stock.`,
      );
      return;
    }

    const existing = cart.find((line) => line.item.id === item.id);

    if (
      existing &&
      item.itemType === "PRODUCT" &&
      existing.quantity >= availableQuantity
    ) {
      setError(`Not enough stock for ${item.name}.`);
      return;
    }

    setCart((current) => {
      const found = current.some((line) => line.item.id === item.id);

      return found
        ? current.map((line) =>
            line.item.id === item.id
              ? { ...line, quantity: line.quantity + 1 }
              : line,
          )
        : [...current, { item, quantity: 1 }];
    });
  }

  function changeQuantity(itemId: number, amount: number) {
    setError("");

    const line = cart.find((item) => item.item.id === itemId);
    if (!line) return;

    const nextQuantity = line.quantity + amount;
    if (nextQuantity < 1) return;

    const availableQuantity = getSaleStock(line.item);

    if (line.item.itemType === "PRODUCT" && nextQuantity > availableQuantity) {
      setError("Quantity exceeds available stock.");
      return;
    }

    setCart((current) =>
      current.map((item) =>
        item.item.id === itemId ? { ...item, quantity: nextQuantity } : item,
      ),
    );
  }

  function removeFromCart(itemId: number) {
    setCart((current) => current.filter((line) => line.item.id !== itemId));
    setError("");
  }

  function clearCart() {
    setCart([]);
    setDiscount("0");
    setPaid("0");
    setError("");
  }

  async function handleCheckout() {
    if (cart.length === 0 || isCheckingOut) {
      setError("Add at least one item before checkout.");
      return;
    }

    setError("");
    setIsCheckingOut(true);

    try {
      const response = await fetch("/api/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId: customerId ? Number(customerId) : null,
          recipient,
          discount: discountValue,
          paid: paidValue,
          lines: cart.map((line) => ({
            itemId: line.item.id,
            quantity: line.quantity,
          })),
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Could not complete sale.");
      }

      if (!result.invoiceNo) {
        throw new Error("Sale saved, but invoice number was not returned.");
      }

      router.push(
        `/invoices/print?invoiceNo=${encodeURIComponent(result.invoiceNo)}`,
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong during checkout.",
      );
      setIsCheckingOut(false);
    }
  }

  const inputClass =
    "w-full rounded-xl border border-white/[0.09] bg-[#080f1d]/80 px-3.5 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-blue-400/60 focus:ring-2 focus:ring-blue-500/10";

  const panelClass =
    "rounded-2xl border border-white/[0.08] bg-[#111b2d]/85 shadow-[0_12px_45px_rgba(0,0,0,0.16)] backdrop-blur-xl";

  return (
    <div className="space-y-6 pb-8 text-white">
      {/* Page header */}
      <header className="relative overflow-hidden rounded-2xl border border-blue-400/15 bg-gradient-to-br from-[#142747] via-[#111d33] to-[#101827] p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-28 size-80 rounded-full bg-blue-500/[0.10] blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 right-1/3 size-60 rounded-full bg-cyan-400/[0.07] blur-3xl" />

        <div className="relative flex flex-wrap items-center justify-between gap-6">
          <div>
            <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-[2.5px] text-blue-300">
              <Sparkles size={14} />
              Sales workspace
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
              Point of Sale<span className="text-blue-400">.</span>
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-slate-400">
              Build your order, manage customer details and generate a
              professional invoice.
            </p>
          </div>

          <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.05] px-5 py-4 backdrop-blur-md">
            <div className="grid size-12 place-items-center rounded-xl bg-blue-500/15 text-blue-300">
              <ShoppingCart size={23} />
            </div>
            <div>
              <p className="text-2xl font-extrabold tabular-nums">
                {totalQuantity}
              </p>
              <p className="text-xs text-slate-400">Units in current cart</p>
            </div>
          </div>
        </div>
      </header>

      {/* Overview cards */}
      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[
          {
            label: "Catalogue",
            value: items.length,
            detail: "Available items",
            icon: Package,
            color: "text-blue-300",
            bg: "bg-blue-500/10",
          },
          {
            label: "Products",
            value: productCount,
            detail: "Inventory products",
            icon: Boxes,
            color: "text-cyan-300",
            bg: "bg-cyan-500/10",
          },
          {
            label: "Services",
            value: serviceCount,
            detail: "Available services",
            icon: Wrench,
            color: "text-violet-300",
            bg: "bg-violet-500/10",
          },
          {
            label: "Order total",
            value: money(total),
            detail: `${totalQuantity} units selected`,
            icon: Wallet,
            color: "text-emerald-300",
            bg: "bg-emerald-500/10",
          },
        ].map((card) => {
          const Icon = card.icon;

          return (
            <div key={card.label} className={`${panelClass} p-4 sm:p-5`}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-400 sm:text-sm">
                  {card.label}
                </span>
                <span
                  className={`grid size-9 place-items-center rounded-xl ${card.bg} ${card.color}`}
                >
                  <Icon size={18} />
                </span>
              </div>
              <p className="mt-4 truncate text-2xl font-extrabold tracking-tight sm:text-3xl">
                {card.value}
              </p>
              <p className="mt-1 text-xs text-slate-500">{card.detail}</p>
            </div>
          );
        })}
      </section>

      {/* Error */}
      {error && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-xl border border-red-400/20 bg-red-500/[0.08] p-4 text-sm text-red-300"
        >
          <CircleAlert size={19} className="shrink-0" />
          <span className="flex-1">{error}</span>
          <button
            type="button"
            onClick={() => setError("")}
            className="rounded-lg p-1 transition hover:bg-red-500/10"
            aria-label="Dismiss error"
          >
            <X size={17} />
          </button>
        </div>
      )}

      {/* Main workspace */}
      <div className="grid grid-cols-1 items-start gap-5 2xl:grid-cols-[minmax(0,1fr)_430px]">
        {/* Catalogue */}
        <section className={`${panelClass} min-w-0 overflow-hidden`}>
          <div className="border-b border-white/[0.07] p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="grid size-9 place-items-center rounded-xl bg-blue-500/10 text-blue-300">
                    <Package size={18} />
                  </span>
                  <h2 className="text-lg font-bold">Product catalogue</h2>
                </div>
                <p className="mt-2 text-xs text-slate-500 sm:text-sm">
                  Select a product or service to add it to your order.
                </p>
              </div>
              <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-slate-300">
                {filteredItems.length} results
              </span>
            </div>

            <div className="relative mt-5">
              <Search
                size={18}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500"
              />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search products, SKU or category..."
                className={`${inputClass} py-3.5 pl-11`}
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-500 hover:text-white"
                  aria-label="Clear search"
                >
                  <X size={16} />
                </button>
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              {(["ALL", "PRODUCT", "SERVICE"] as const).map((tab) => {
                const selected = activeTab === tab;

                return (
                  <button
                    type="button"
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`rounded-xl border px-4 py-2.5 text-xs font-bold transition sm:text-sm ${
                      selected
                        ? "border-blue-400/30 bg-blue-500 text-white shadow-lg shadow-blue-500/15"
                        : "border-white/[0.08] bg-white/[0.025] text-slate-400 hover:border-blue-400/30 hover:text-white"
                    }`}
                  >
                    {tab === "ALL"
                      ? "All items"
                      : tab === "PRODUCT"
                        ? "Products"
                        : "Services"}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-4 sm:p-6">
            {filteredItems.length > 0 ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 2xl:grid-cols-3">
                {filteredItems.map((item) => {
                  const availableQuantity = getSaleStock(item);
                  const outOfStock =
                    item.itemType === "PRODUCT" && availableQuantity <= 0;
                  const areaPriced = isAreaPriced(item);
                  const cartLine = cart.find(
                    (line) => line.item.id === item.id,
                  );
                  const quantityInCart = cartLine?.quantity ?? 0;

                  return (
                    <button
                      type="button"
                      key={item.id}
                      disabled={outOfStock}
                      onClick={() => addToCart(item)}
                      className="group relative flex min-h-[205px] flex-col rounded-2xl border border-white/[0.075] bg-[#0a1220]/65 p-4 text-left transition duration-200 hover:-translate-y-0.5 hover:border-blue-400/40 hover:bg-blue-500/[0.045] hover:shadow-xl hover:shadow-blue-950/20 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <div className="flex w-full items-center justify-between">
                        <span
                          className={`grid size-10 place-items-center rounded-xl border ${
                            item.itemType === "SERVICE"
                              ? "border-violet-400/15 bg-violet-500/10 text-violet-300"
                              : "border-blue-400/15 bg-blue-500/10 text-blue-300"
                          }`}
                        >
                          {item.itemType === "SERVICE" ? (
                            <Wrench size={19} />
                          ) : (
                            <Package size={19} />
                          )}
                        </span>

                        <div className="flex items-center gap-2">
                          {quantityInCart > 0 && (
                            <span className="rounded-lg border border-blue-400/20 bg-blue-500/10 px-2 py-1 text-[11px] font-bold text-blue-300">
                              {quantityInCart} added
                            </span>
                          )}
                          <span className="grid size-8 place-items-center rounded-lg bg-white/[0.06] text-slate-400 transition group-hover:bg-blue-500 group-hover:text-white">
                            <Plus size={16} />
                          </span>
                        </div>
                      </div>

                      <div className="mt-4 w-full">
                        <h3 className="line-clamp-1 text-sm font-bold text-white">
                          {item.name}
                        </h3>
                        <p className="mt-1 text-xs text-slate-500">
                          {item.sku || item.category || "Uncategorized"}
                        </p>
                      </div>

                      {areaPriced && (
                        <div className="mt-3 w-full rounded-xl border border-blue-400/15 bg-blue-500/[0.045] p-3">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-blue-300">
                            <Ruler size={13} />
                            Dimension pricing
                          </div>
                          <p className="mt-2 text-xs text-slate-300">
                            {item.widthInch ?? "—"} × {item.heightInch ?? "—"}{" "}
                            inches
                          </p>
                          <p className="mt-1 text-xs text-slate-400">
                            {getArea(item).toFixed(2)} {getAreaUnit(item)}
                          </p>
                          <p className="mt-2 text-xs font-semibold text-blue-300">
                            {money(item.rate)} / {getAreaUnit(item)}
                          </p>
                        </div>
                      )}

                      <div className="mt-auto flex w-full items-end justify-between gap-2 pt-4">
                        <div>
                          <p className="text-lg font-extrabold text-white">
                            {money(item.price)}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {areaPriced ? "Per piece" : `Per ${item.unit}`}
                          </p>
                        </div>

                        {item.itemType === "PRODUCT" && (
                          <div
                            className={`text-right text-xs ${
                              outOfStock
                                ? "text-red-400"
                                : availableQuantity <= 5
                                  ? "text-amber-300"
                                  : "text-slate-400"
                            }`}
                          >
                            <div className="flex items-center justify-end gap-1">
                              <Boxes size={13} />
                              {item.stock} pcs
                            </div>
                            {item.unit.toLowerCase() === "pair" && (
                              <p className="mt-1 text-[10px] text-blue-300">
                                {availableQuantity} pairs available
                              </p>
                            )}
                          </div>
                        )}
                      </div>

                      {outOfStock && (
                        <p className="mt-2 text-xs font-semibold text-red-400">
                          {item.unit.toLowerCase() === "pair"
                            ? "Not enough pieces for one pair"
                            : "Out of stock"}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="flex min-h-[300px] flex-col items-center justify-center rounded-xl border border-dashed border-white/10 text-center">
                <span className="grid size-14 place-items-center rounded-2xl bg-white/[0.04] text-slate-500">
                  <Package size={27} />
                </span>
                <h3 className="mt-4 font-bold">No items found</h3>
                <p className="mt-1 text-sm text-slate-500">
                  Try another search term or category.
                </p>
              </div>
            )}
          </div>
        </section>

        {/* Sale panel */}
        <aside className={`${panelClass} overflow-hidden 2xl:sticky 2xl:top-5`}>
          <div className="relative overflow-hidden border-b border-white/[0.07] bg-gradient-to-r from-blue-600/15 to-cyan-500/[0.04] p-5">
            <div className="pointer-events-none absolute -right-8 -top-12 size-36 rounded-full bg-blue-500/10 blur-2xl" />
            <div className="relative flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <ShoppingCart size={19} className="text-blue-300" />
                  <h2 className="text-lg font-bold">Current sale</h2>
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  Review and complete your order
                </p>
              </div>
              <span className="rounded-xl border border-blue-400/20 bg-blue-500/10 px-3 py-2 text-xs font-bold text-blue-300">
                {cart.length} lines
              </span>
            </div>
          </div>

          <div className="space-y-5 p-4 sm:p-5">
            {/* Customer */}
            <div>
              <label
                htmlFor="pos-customer"
                className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400"
              >
                <UserRound size={15} className="text-blue-300" />
                Customer
              </label>
              <select
                id="pos-customer"
                value={customerId}
                onChange={(event) => setCustomerId(event.target.value)}
                className={inputClass}
              >
                <option value="">Walk-in customer</option>
                {customers.map((customer) => (
                  <option key={customer.id} value={customer.id}>
                    {customer.name}
                    {customer.phone ? ` — ${customer.phone}` : ""}
                  </option>
                ))}
              </select>
            </div>

            {/* Recipient details toggle */}
            <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#0a1220]/50">
              <button
                type="button"
                onClick={() => setShowRecipient((value) => !value)}
                className="flex w-full items-center justify-between gap-3 p-4 text-left transition hover:bg-white/[0.025]"
              >
                <span className="flex items-center gap-3">
                  <span className="grid size-9 place-items-center rounded-lg bg-cyan-500/10 text-cyan-300">
                    <ClipboardList size={17} />
                  </span>
                  <span>
                    <span className="block text-sm font-bold">
                      Invoice recipient
                    </span>
                    <span className="mt-1 block text-[11px] text-slate-500">
                      Optional details for printed invoice
                    </span>
                  </span>
                </span>
                <ChevronDown
                  size={17}
                  className={`text-slate-500 transition ${showRecipient ? "rotate-180" : ""}`}
                />
              </button>

              {showRecipient && (
                <div className="space-y-3 border-t border-white/[0.07] p-4">
                  {recipientFields.map((field) => (
                    <div key={field.key}>
                      <label
                        htmlFor={`recipient-${field.key}`}
                        className="mb-1.5 block text-xs font-semibold text-slate-400"
                      >
                        {field.label}
                      </label>
                      <input
                        id={`recipient-${field.key}`}
                        value={recipient[field.key]}
                        onChange={(event) =>
                          setRecipient((current) => ({
                            ...current,
                            [field.key]: event.target.value,
                          }))
                        }
                        placeholder={field.placeholder}
                        className={inputClass}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Cart */}
            <div>
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-bold">Order items</h3>
                {cart.length > 0 && (
                  <button
                    type="button"
                    onClick={clearCart}
                    className="flex items-center gap-1.5 text-xs font-semibold text-red-400 transition hover:text-red-300"
                  >
                    <RotateCcw size={13} />
                    Clear all
                  </button>
                )}
              </div>

              {cart.length > 0 ? (
                <div className="max-h-[390px] space-y-3 overflow-y-auto pr-1">
                  {cart.map((line) => {
                    const areaPriced = isAreaPriced(line.item);

                    return (
                      <div
                        key={line.item.id}
                        className="rounded-xl border border-white/[0.075] bg-[#0a1220]/65 p-3.5"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <h4 className="truncate text-sm font-bold text-white">
                              {line.item.name}
                            </h4>
                            <p className="mt-1 text-xs text-slate-500">
                              {money(line.item.price)} × {line.quantity}{" "}
                              {line.item.unit}
                            </p>
                            {areaPriced && (
                              <p className="mt-1 text-[11px] text-blue-300">
                                {line.item.widthInch} × {line.item.heightInch}{" "}
                                in · {getArea(line.item).toFixed(2)}{" "}
                                {getAreaUnit(line.item)}
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => removeFromCart(line.item.id)}
                            aria-label={`Remove ${line.item.name}`}
                            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-red-500/10 hover:text-red-400"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>

                        <div className="mt-3 flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => changeQuantity(line.item.id, -1)}
                              aria-label="Decrease quantity"
                              className="grid size-8 place-items-center rounded-lg border border-white/10 bg-white/[0.04] text-slate-300 transition hover:border-blue-400/30 hover:text-white"
                            >
                              <Minus size={13} />
                            </button>
                            <span className="min-w-6 text-center text-sm font-bold tabular-nums">
                              {line.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => changeQuantity(line.item.id, 1)}
                              aria-label="Increase quantity"
                              className="grid size-8 place-items-center rounded-lg border border-white/10 bg-white/[0.04] text-slate-300 transition hover:border-blue-400/30 hover:text-white"
                            >
                              <Plus size={13} />
                            </button>
                          </div>
                          <strong className="text-sm font-bold text-blue-300">
                            {money(line.item.price * line.quantity)}
                          </strong>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-white/10 bg-[#0a1220]/40 px-4 py-9 text-center">
                  <ShoppingBag size={28} className="mx-auto text-slate-600" />
                  <p className="mt-3 text-sm font-semibold text-slate-300">
                    Your cart is empty
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Choose an item from the catalogue to get started.
                  </p>
                </div>
              )}
            </div>

            {/* Totals */}
            <div className="space-y-4 border-t border-white/[0.08] pt-5">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-400">Subtotal</span>
                <strong className="text-slate-200">{money(subtotal)}</strong>
              </div>

              <div className="flex items-center justify-between gap-3">
                <label
                  htmlFor="pos-discount"
                  className="flex items-center gap-2 text-sm text-slate-400"
                >
                  <Tag size={14} />
                  Discount
                </label>
                <div className="relative w-36">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-500">
                    ৳
                  </span>
                  <input
                    id="pos-discount"
                    type="number"
                    min="0"
                    max={subtotal}
                    step="0.01"
                    value={discount}
                    onChange={(event) => setDiscount(event.target.value)}
                    className={`${inputClass} py-2.5 pl-7 text-right`}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-white/[0.07] pt-4">
                <span className="text-sm font-bold text-white">
                  Total amount
                </span>
                <strong className="text-2xl font-extrabold tracking-tight text-blue-300">
                  {money(total)}
                </strong>
              </div>

              <div className="flex items-center justify-between gap-3">
                <label
                  htmlFor="pos-paid"
                  className="flex items-center gap-2 text-sm text-slate-400"
                >
                  <CreditCard size={14} />
                  Amount paid
                </label>
                <div className="relative w-36">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-500">
                    ৳
                  </span>
                  <input
                    id="pos-paid"
                    type="number"
                    min="0"
                    step="0.01"
                    value={paid}
                    onChange={(event) => setPaid(event.target.value)}
                    className={`${inputClass} py-2.5 pl-7 text-right`}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-amber-400/15 bg-amber-500/[0.055] p-3.5">
                <span className="flex items-center gap-2 text-sm font-semibold text-amber-200">
                  <Wallet size={16} />
                  Remaining due
                </span>
                <strong className="text-lg font-extrabold text-amber-300">
                  {money(due)}
                </strong>
              </div>

              {cart.length > 0 && (
                <div className="flex items-center gap-2 text-xs">
                  {due === 0 ? (
                    <>
                      <CheckCircle2 size={15} className="text-emerald-400" />
                      <span className="text-emerald-400">Fully paid</span>
                    </>
                  ) : paidValue > 0 ? (
                    <>
                      <CircleAlert size={15} className="text-amber-400" />
                      <span className="text-amber-400">Partial payment</span>
                    </>
                  ) : (
                    <>
                      <CircleAlert size={15} className="text-slate-500" />
                      <span className="text-slate-400">Payment pending</span>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Checkout */}
            <button
              type="button"
              disabled={cart.length === 0 || isCheckingOut}
              onClick={handleCheckout}
              className="group flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-blue-500 px-4 py-4 text-sm font-extrabold text-white shadow-lg shadow-blue-600/15 transition hover:from-blue-500 hover:to-cyan-500 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isCheckingOut ? (
                <>
                  <span className="size-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                  Processing sale...
                </>
              ) : (
                <>
                  <Receipt size={18} />
                  Complete sale
                  <ArrowRight
                    size={17}
                    className="transition group-hover:translate-x-1"
                  />
                </>
              )}
            </button>

            <p className="text-center text-[11px] text-slate-500">
              Your invoice will be generated after checkout.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
