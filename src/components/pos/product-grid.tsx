
"use client";

import {
  Search,
  Plus,
  Package,
  Wrench,
  Boxes,
  Ruler,
} from "lucide-react";

export type Item = {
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

export type CartItem = {
  item: Item;
  quantity: number;
};

type ProductGridProps = {
  items: Item[];
  cart: CartItem[];
  search: string;
  setSearch: (value: string) => void;
  activeTab: "ALL" | "PRODUCT" | "SERVICE";
  setActiveTab: (value: "ALL" | "PRODUCT" | "SERVICE") => void;
  onAddToCart: (item: Item) => void;
};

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
  return item.unit.toLowerCase() === "sq.ft"
    ? "sq.ft"
    : "sq.inch";
}

export default function ProductGrid({
  items,
  cart,
  search,
  setSearch,
  activeTab,
  setActiveTab,
  onAddToCart,
}: ProductGridProps) {
  const query = search.trim().toLowerCase();

  const filteredItems = items.filter((item) => {
    const matchesSearch =
      item.name.toLowerCase().includes(query) ||
      (item.sku ?? "").toLowerCase().includes(query) ||
      item.category.toLowerCase().includes(query);

    const matchesType =
      activeTab === "ALL" || item.itemType === activeTab;

    return matchesSearch && matchesType;
  });

  return (
    <section className="min-w-0 overflow-hidden rounded-2xl border border-slate-700/70 bg-[#121b2d]">
      {/* Catalogue heading */}
      <div className="border-b border-slate-700/70 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">
              Product Catalogue
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Select products and services for your sale.
            </p>
          </div>

          <span className="rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-2 text-xs font-semibold text-slate-300">
            {filteredItems.length} results
          </span>
        </div>

        {/* Search */}
        <div className="relative mt-5">
          <Search
            size={18}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500"
          />

          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name, SKU or category..."
            className="w-full rounded-xl border border-slate-700 bg-[#0b1120] py-3 pl-11 pr-4 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-blue-500"
          />
        </div>

        {/* Filters */}
        <div className="mt-4 flex flex-wrap gap-2">
          {(["ALL", "PRODUCT", "SERVICE"] as const).map((tab) => {
            const selected = activeTab === tab;

            return (
              <button
                type="button"
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`rounded-lg border px-4 py-2 text-sm font-semibold transition ${
                  selected
                    ? "border-blue-500/40 bg-blue-600 text-white"
                    : "border-slate-700 bg-slate-800/70 text-slate-400 hover:border-blue-500/30 hover:text-white"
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

      {/* Product cards */}
      <div className="p-5">
        {filteredItems.length > 0 ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 2xl:grid-cols-3">
            {filteredItems.map((item) => {
              const availableQuantity = getSaleStock(item);

              const outOfStock =
                item.itemType === "PRODUCT" &&
                availableQuantity <= 0;

              const areaPriced = isAreaPriced(item);

              const cartLine = cart.find(
                (line) => line.item.id === item.id
              );

              const quantityInCart = cartLine?.quantity ?? 0;

              return (
                <button
                  type="button"
                  key={item.id}
                  disabled={outOfStock}
                  onClick={() => onAddToCart(item)}
                  className="group relative flex min-h-[210px] flex-col rounded-xl border border-slate-700/70 bg-[#0b1120]/70 p-4 text-left transition hover:border-blue-500/50 hover:bg-blue-500/[0.04] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <div className="flex w-full items-center justify-between">
                    <div className="grid size-10 place-items-center rounded-xl border border-blue-500/20 bg-blue-500/10 text-blue-400">
                      {item.itemType === "SERVICE" ? (
                        <Wrench size={19} />
                      ) : (
                        <Package size={19} />
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {quantityInCart > 0 && (
                        <span className="rounded-md bg-blue-500/15 px-2 py-1 text-xs font-bold text-blue-300">
                          {quantityInCart} added
                        </span>
                      )}

                      <span className="grid size-7 place-items-center rounded-lg bg-slate-800 text-slate-400 transition group-hover:bg-blue-600 group-hover:text-white">
                        <Plus size={16} />
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 w-full">
                    <h3 className="line-clamp-1 text-sm font-bold text-white">
                      {item.name}
                    </h3>

                    <p className="mt-1 text-xs text-slate-500">
                      {item.sku || item.category}
                    </p>
                  </div>

                  {/* Area pricing */}
                  {areaPriced && (
                    <div className="mt-3 w-full rounded-lg border border-blue-500/15 bg-blue-500/[0.05] p-2.5">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-300">
                        <Ruler size={13} />
                        Dimension pricing
                      </div>

                      <p className="mt-1 text-xs text-slate-300">
                        {item.widthInch ?? "—"} × {item.heightInch ?? "—"} inches
                      </p>

                      <p className="mt-1 text-xs text-slate-400">
                        {getArea(item).toFixed(2)} {getAreaUnit(item)}
                      </p>

                      <p className="mt-1 text-xs font-semibold text-blue-300">
                        {money(item.rate)} / {getAreaUnit(item)}
                      </p>
                    </div>
                  )}

                  <div className="mt-auto flex w-full items-end justify-between gap-2 pt-4">
                    <div>
                      <p className="text-lg font-bold text-white">
                        {money(item.price)}
                      </p>

                      <p className="text-xs text-slate-500">
                        {areaPriced
                          ? "Per piece"
                          : `Per ${item.unit}`}
                      </p>
                    </div>

                    {item.itemType === "PRODUCT" && (
                      <span
                        className={`flex flex-col items-end gap-1 text-xs ${
                          outOfStock
                            ? "text-red-400"
                            : availableQuantity <= 5
                              ? "text-amber-400"
                              : "text-slate-400"
                        }`}
                      >
                        <span className="flex items-center gap-1">
                          <Boxes size={13} />
                          {item.stock} pcs
                        </span>

                        {item.unit.toLowerCase() === "pair" && (
                          <span className="text-blue-300">
                            {availableQuantity} pairs available
                          </span>
                        )}
                      </span>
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
          <div className="flex min-h-[300px] flex-col items-center justify-center text-center">
            <div className="grid size-14 place-items-center rounded-2xl bg-slate-800 text-slate-500">
              <Package size={27} />
            </div>

            <h3 className="mt-4 font-bold text-white">
              No items found
            </h3>

            <p className="mt-1 text-sm text-slate-500">
              Try a different search or category.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
