
"use client";

import {
  ShoppingCart,
  UserRound,
  Trash2,
  Plus,
  Minus,
  Ruler,
  ShoppingBag,
  CreditCard,
  Wallet,
  CircleAlert,
  CheckCircle2,
  Receipt,
  ArrowRight,
} from "lucide-react";

import type { Item, CartItem } from "./product-grid";

export type Customer = {
  id: number;
  name: string;
  phone: string | null;
};

export type RecipientDetails = {
  designation: string;
  company: string;
  addressLine1: string;
  site: string;
  addressLine2: string;
  subject: string;
};

type CartProps = {
  cart: CartItem[];
  customers: Customer[];
  customerId: string;
  setCustomerId: (value: string) => void;
  recipient: RecipientDetails;
  setRecipient: React.Dispatch<React.SetStateAction<RecipientDetails>>;
  discount: string;
  setDiscount: (value: string) => void;
  paid: string;
  setPaid: (value: string) => void;
  subtotal: number;
  discountValue: number;
  total: number;
  paidValue: number;
  due: number;
  totalQuantity: number;
  isCheckingOut: boolean;
  onChangeQuantity: (itemId: number, amount: number) => void;
  onRemove: (itemId: number) => void;
  onClear: () => void;
  onCheckout: () => void;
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
  {
    key: "company",
    label: "Company Name",
    placeholder: "Techno HVAC Ltd",
  },
  {
    key: "addressLine1",
    label: "Address Line 1",
    placeholder: "House No. 77, Road No. 04",
  },
  {
    key: "site",
    label: "Site (Optional)",
    placeholder: "Project site name",
  },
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
  return item.unit.toLowerCase() === "sq.ft"
    ? "sq.ft"
    : "sq.inch";
}

export default function Cart({
  cart,
  customers,
  customerId,
  setCustomerId,
  recipient,
  setRecipient,
  discount,
  setDiscount,
  paid,
  setPaid,
  subtotal,
  total,
  paidValue,
  due,
  totalQuantity,
  isCheckingOut,
  onChangeQuantity,
  onRemove,
  onClear,
  onCheckout,
}: CartProps) {
  return (
    <aside className="overflow-hidden rounded-2xl border border-slate-700/70 bg-[#121b2d] xl:sticky xl:top-5">
      {/* Cart heading */}
      <div className="flex items-center justify-between border-b border-slate-700/70 p-5">
        <div>
          <h2 className="text-lg font-bold">Current Sale</h2>
          <p className="mt-1 text-xs text-slate-400">
            Review your selected items
          </p>
        </div>

        <div className="grid size-10 place-items-center rounded-xl border border-blue-500/20 bg-blue-500/10 text-blue-400">
          <ShoppingCart size={19} />
        </div>
      </div>

      <div className="space-y-5 p-5">
        {/* Customer selection */}
        <div>
          <label
            htmlFor="pos-customer"
            className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-300"
          >
            <UserRound size={16} className="text-blue-400" />
            Select Customer
          </label>

          <select
            id="pos-customer"
            value={customerId}
            onChange={(event) => setCustomerId(event.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-[#0b1120] px-3 py-3 text-sm text-white outline-none transition focus:border-blue-500"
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

        {/* Recipient details */}
        <div className="space-y-3 rounded-xl border border-slate-700/70 bg-[#0b1120]/60 p-4">
          <div>
            <h3 className="text-sm font-bold text-white">
              Invoice Recipient Details
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              These details will appear on the printed invoice.
            </p>
          </div>

          {recipientFields.map((field) => (
            <div key={field.key}>
              <label
                htmlFor={`recipient-${field.key}`}
                className="mb-1.5 block text-xs font-semibold text-slate-300"
              >
                {field.label}
              </label>

              <input
                id={`recipient-${field.key}`}
                type="text"
                value={recipient[field.key]}
                onChange={(event) =>
                  setRecipient((current) => ({
                    ...current,
                    [field.key]: event.target.value,
                  }))
                }
                placeholder={field.placeholder}
                className="w-full rounded-lg border border-slate-700 bg-[#121b2d] px-3 py-2.5 text-sm text-white outline-none placeholder:text-slate-500 focus:border-blue-500"
              />
            </div>
          ))}
        </div>

        {/* Cart items */}
        <div>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-200">
              Cart Items
            </h3>

            <div className="flex items-center gap-3">
              <span className="text-xs text-slate-500">
                {cart.length} lines
              </span>

              {cart.length > 0 && (
                <button
                  type="button"
                  onClick={onClear}
                  className="text-xs font-semibold text-red-400 transition hover:text-red-300"
                >
                  Clear all
                </button>
              )}
            </div>
          </div>

          {cart.length > 0 ? (
            <div className="max-h-[390px] space-y-3 overflow-y-auto pr-1">
              {cart.map((line) => {
                const areaPriced = isAreaPriced(line.item);

                return (
                  <div
                    key={line.item.id}
                    className="rounded-xl border border-slate-700/70 bg-[#0b1120]/70 p-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h4 className="truncate text-sm font-semibold text-white">
                          {line.item.name}
                        </h4>

                        <p className="mt-1 text-xs text-slate-400">
                          {money(line.item.price)} × {line.quantity}{" "}
                          {line.item.unit}
                        </p>

                        {areaPriced && (
                          <p className="mt-1 text-xs text-blue-300">
                            {line.item.widthInch} × {line.item.heightInch} in ·{" "}
                            {getArea(line.item).toFixed(2)}{" "}
                            {getAreaUnit(line.item)}
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => onRemove(line.item.id)}
                        aria-label={`Remove ${line.item.name}`}
                        className="rounded-lg p-1.5 text-slate-500 transition hover:bg-red-500/10 hover:text-red-400"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onChangeQuantity(line.item.id, -1)}
                          aria-label="Decrease quantity"
                          className="grid size-7 place-items-center rounded-lg border border-slate-700 bg-slate-800 text-slate-300 transition hover:border-blue-500/40 hover:text-white"
                        >
                          <Minus size={13} />
                        </button>

                        <span className="min-w-6 text-center text-sm font-bold text-white">
                          {line.quantity}
                        </span>

                        <button
                          type="button"
                          onClick={() => onChangeQuantity(line.item.id, 1)}
                          aria-label="Increase quantity"
                          className="grid size-7 place-items-center rounded-lg border border-slate-700 bg-slate-800 text-slate-300 transition hover:border-blue-500/40 hover:text-white"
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
            <div className="rounded-xl border border-dashed border-slate-700 bg-[#0b1120]/50 px-4 py-10 text-center">
              <ShoppingBag size={29} className="mx-auto text-slate-600" />

              <p className="mt-3 text-sm font-semibold text-slate-300">
                Your cart is empty
              </p>

              <p className="mt-1 text-xs text-slate-500">
                Select an item from the catalogue.
              </p>
            </div>
          )}
        </div>

        {/* Payment summary */}
        <div className="space-y-4 border-t border-slate-700/70 pt-5">
          <div className="flex items-center justify-between text-sm">
            <span className="text-slate-400">Subtotal</span>
            <strong className="text-white">{money(subtotal)}</strong>
          </div>

          <div className="flex items-center justify-between gap-3">
            <label htmlFor="pos-discount" className="text-sm text-slate-400">
              Discount (৳)
            </label>

            <input
              id="pos-discount"
              type="number"
              min="0"
              max={subtotal}
              step="0.01"
              value={discount}
              onChange={(event) => setDiscount(event.target.value)}
              className="w-32 rounded-lg border border-slate-700 bg-[#0b1120] px-3 py-2 text-right text-sm text-white outline-none focus:border-blue-500"
            />
          </div>

          <div className="flex items-center justify-between border-t border-slate-700/70 pt-4">
            <span className="font-semibold text-white">
              Total Amount
            </span>

            <strong className="text-2xl font-bold text-blue-300">
              {money(total)}
            </strong>
          </div>

          <div className="flex items-center justify-between gap-3">
            <label htmlFor="pos-paid" className="text-sm text-slate-400">
              Amount Paid (৳)
            </label>

            <input
              id="pos-paid"
              type="number"
              min="0"
              step="0.01"
              value={paid}
              onChange={(event) => setPaid(event.target.value)}
              className="w-32 rounded-lg border border-slate-700 bg-[#0b1120] px-3 py-2 text-right text-sm text-white outline-none focus:border-blue-500"
            />
          </div>

          {/* Due */}
          <div className="flex items-center justify-between rounded-xl border border-amber-500/20 bg-amber-500/[0.06] p-3">
            <div className="flex items-center gap-2">
              <CreditCard size={17} className="text-amber-400" />
              <span className="text-sm font-semibold text-amber-300">
                Remaining Due
              </span>
            </div>

            <strong className="text-lg font-bold text-amber-300">
              {money(due)}
            </strong>
          </div>

          {/* Payment status */}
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

        {/* Checkout button */}
        <button
          type="button"
          disabled={cart.length === 0 || isCheckingOut}
          onClick={onCheckout}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-600/10 transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {isCheckingOut ? (
            <>
              <span className="size-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
              Processing Sale...
            </>
          ) : (
            <>
              <Receipt size={18} />
              Complete Sale
              <ArrowRight size={17} />
            </>
          )}
        </button>

        <p className="text-center text-xs text-slate-500">
          Complete the sale to generate your invoice.
        </p>
      </div>
    </aside>
  );
}
