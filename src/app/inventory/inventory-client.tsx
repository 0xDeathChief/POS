
"use client";

import { useMemo, useState, type FormEvent } from "react";
import {
  Archive,
  Boxes,
  Check,
  ChevronDown,
  CircleAlert,
  Package,
  PackagePlus,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Tags,
  Trash2,
  Wrench,
  X,
} from "lucide-react";
import { toast } from "react-toastify";

type ItemType = "PRODUCT" | "SERVICE";

type StatusFilter =
  | "ALL"
  | "ACTIVE"
  | "LOW_STOCK"
  | "OUT_OF_STOCK"
  | "INACTIVE";

type TypeFilter = "ALL" | ItemType;

export type InventoryItem = {
  id: number;
  name: string;
  sku: string | null;
  itemType: ItemType;
  category: string | null;
  unit: string;
  description: string | null;
  costPrice: number;
  sellPrice: number;
  stock: number;
  lowStockAt: number;
  widthInch: number | null;
  heightInch: number | null;
  areaSqInch: number | null;
  active: boolean;
};

type ItemDraft = {
  name: string;
  sku: string;
  itemType: ItemType;
  category: string;
  unit: string;
  description: string;
  costPrice: string;
  sellPrice: string;
  stock: string;
  lowStockAt: string;
  widthInch: string;
  heightInch: string;
};

const emptyDraft: ItemDraft = {
  name: "",
  sku: "",
  itemType: "PRODUCT",
  category: "",
  unit: "pcs",
  description: "",
  costPrice: "0",
  sellPrice: "0",
  stock: "0",
  lowStockAt: "5",
  widthInch: "",
  heightInch: "",
};

const UNIT_OPTIONS = [
  { value: "pcs", label: "Pieces (pcs)" },
  { value: "ft", label: "Feet (ft)" },
  { value: "inch", label: "Inch (inch)" },
  { value: "sq.inch", label: "Square Inch (sq.inch)" },
  { value: "sq.ft", label: "Square Foot (sq.ft)" },
  { value: "meter", label: "Meter (m)" },
  { value: "kg", label: "Kilogram (kg)" },
  { value: "gram", label: "Gram (g)" },
  { value: "liter", label: "Liter (L)" },
  { value: "set", label: "Set" },
  { value: "roll", label: "Roll" },
  { value: "pair", label: "Pair" },
] as const;

const currency = (amount: number) =>
  `৳${Number(amount || 0).toLocaleString("en-BD", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

// Calculate the area of one product.
function getItemArea(item: InventoryItem) {
  if (item.unit !== "sq.inch") return 1;

  return Number(
    item.areaSqInch ??
      Number(item.widthInch || 0) * Number(item.heightInch || 0),
  );
}

// Actual selling price of one complete product.
function getSingleProductPrice(item: InventoryItem) {
  return Number(item.sellPrice || 0) * getItemArea(item);
}

// Actual cost price of one complete product.
function getSingleCostPrice(item: InventoryItem) {
  return Number(item.costPrice || 0) * getItemArea(item);
}

// Total selling value of available product stock.
function getTotalStockValue(item: InventoryItem) {
  if (item.itemType === "SERVICE") return 0;

  return getSingleProductPrice(item) * Number(item.stock || 0);
}

function stockStatus(item: InventoryItem) {
  if (!item.active) {
    return { label: "Archived", className: "inactive" };
  }

  if (item.itemType === "SERVICE") {
    return { label: "Active", className: "active" };
  }

  if (item.stock <= 0) {
    return { label: "Out of stock", className: "out" };
  }

  if (item.stock <= item.lowStockAt) {
    return { label: "Low stock", className: "low" };
  }

  return { label: "In stock", className: "good" };
}

export default function InventoryClient({
  initialItems,
}: {
  initialItems: InventoryItem[];
}) {
  // Inventory data
  const [items, setItems] = useState(initialItems);

  // Search and filters
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("ALL");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");

  // Modal and form
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] =
    useState<InventoryItem | null>(null);
  const [draft, setDraft] = useState<ItemDraft>(emptyDraft);

  // Loading and feedback
  const [saving, setSaving] = useState(false);
  const [changingId, setChangingId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Unique categories
  const categories = useMemo(() => {
    return [
      ...new Set(
        items
          .map((item) => item.category)
          .filter(
            (category): category is string => Boolean(category),
          ),
      ),
    ].sort((a, b) => a.localeCompare(b));
  }, [items]);

  // Filter inventory
  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();

    return items.filter((item) => {
      const matchesSearch =
        !query ||
        item.name.toLowerCase().includes(query) ||
        (item.sku ?? "").toLowerCase().includes(query) ||
        (item.category ?? "").toLowerCase().includes(query);

      const matchesType =
        typeFilter === "ALL" || item.itemType === typeFilter;

      const matchesCategory =
        categoryFilter === "ALL" ||
        item.category === categoryFilter;

      const matchesStatus =
        statusFilter === "ALL" ||
        (statusFilter === "ACTIVE" && item.active) ||
        (statusFilter === "INACTIVE" && !item.active) ||
        (statusFilter === "LOW_STOCK" &&
          item.active &&
          item.itemType === "PRODUCT" &&
          item.stock > 0 &&
          item.stock <= item.lowStockAt) ||
        (statusFilter === "OUT_OF_STOCK" &&
          item.active &&
          item.itemType === "PRODUCT" &&
          item.stock <= 0);

      return (
        matchesSearch &&
        matchesType &&
        matchesCategory &&
        matchesStatus
      );
    });
  }, [
    items,
    search,
    typeFilter,
    categoryFilter,
    statusFilter,
  ]);

  // Dashboard counts
  const activeCount = items.filter(
    (item) => item.active,
  ).length;

  const productCount = items.filter(
    (item) => item.active && item.itemType === "PRODUCT",
  ).length;

  const serviceCount = items.filter(
    (item) => item.active && item.itemType === "SERVICE",
  ).length;

  const lowStockCount = items.filter(
    (item) =>
      item.active &&
      item.itemType === "PRODUCT" &&
      item.stock <= item.lowStockAt,
  ).length;

  // Custom unit detection
  const unitIsCustom = !UNIT_OPTIONS.some(
    (unit) => unit.value === draft.unit,
  );

  // Square-inch pricing
  const usesAreaPricing = draft.unit === "sq.inch";

  const parsedWidthInch = Number(draft.widthInch);
  const parsedHeightInch = Number(draft.heightInch);

  const dimensionsAreValid =
    draft.widthInch.trim() !== "" &&
    draft.heightInch.trim() !== "" &&
    Number.isFinite(parsedWidthInch) &&
    Number.isFinite(parsedHeightInch) &&
    parsedWidthInch > 0 &&
    parsedHeightInch > 0;

  const calculatedAreaSqInch = dimensionsAreValid
    ? Math.round(
        parsedWidthInch * parsedHeightInch * 100,
      ) / 100
    : 0;

  const costPerItem =
    calculatedAreaSqInch * (Number(draft.costPrice) || 0);

  const sellPerItem =
    calculatedAreaSqInch * (Number(draft.sellPrice) || 0);

  // Open create modal
  function openCreate() {
    setEditingItem(null);
    setDraft({ ...emptyDraft });
    setError("");
    setNotice("");
    setModalOpen(true);
  }

  // Open edit modal
  function openEdit(item: InventoryItem) {
    setEditingItem(item);

    setDraft({
      name: item.name,
      sku: item.sku ?? "",
      itemType: item.itemType,
      category: item.category ?? "",
      unit: item.unit || "pcs",
      description: item.description ?? "",
      costPrice: String(item.costPrice),
      sellPrice: String(item.sellPrice),
      stock: String(item.stock),
      lowStockAt: String(item.lowStockAt),
      widthInch:
        item.widthInch == null ? "" : String(item.widthInch),
      heightInch:
        item.heightInch == null ? "" : String(item.heightInch),
    });

    setError("");
    setNotice("");
    setModalOpen(true);
  }

  // Update form fields
  function updateDraft<K extends keyof ItemDraft>(
    key: K,
    value: ItemDraft[K],
  ) {
    setDraft((current) => ({
      ...current,
      [key]: value,
    }));
  }

  // Save a new or existing item
  async function saveItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!draft.name.trim()) {
      setError("Enter an item name.");
      return;
    }

    if (!draft.unit.trim()) {
      setError(
        "Enter a valid unit, such as pcs, ft, sq.inch or a custom unit.",
      );
      return;
    }

    if (draft.unit === "sq.inch") {
      if (!dimensionsAreValid) {
        setError(
          "Enter a width and height greater than zero to calculate square inches.",
        );
        return;
      }

      if (calculatedAreaSqInch > 9999999999.99) {
        setError("The calculated area is too large.");
        return;
      }
    }

    const numericFields = [
      draft.costPrice,
      draft.sellPrice,
      draft.stock,
      draft.lowStockAt,
    ];

    if (
      numericFields.some(
        (value) =>
          value.trim() === "" ||
          !Number.isFinite(Number(value)) ||
          Number(value) < 0,
      )
    ) {
      setError(
        "Price and stock fields must contain valid non-negative numbers.",
      );
      return;
    }

    if (
      ![draft.stock, draft.lowStockAt].every((value) =>
        Number.isSafeInteger(Number(value)),
      )
    ) {
      setError(
        "Stock and low-stock threshold must be whole numbers.",
      );
      return;
    }

    const payload = {
      ...draft,
      costPrice: Number(draft.costPrice),
      sellPrice: Number(draft.sellPrice),
      stock:
        draft.itemType === "SERVICE"
          ? 0
          : Number(draft.stock),
      lowStockAt:
        draft.itemType === "SERVICE"
          ? 0
          : Number(draft.lowStockAt),
      widthInch: usesAreaPricing
        ? Number(draft.widthInch)
        : null,
      heightInch: usesAreaPricing
        ? Number(draft.heightInch)
        : null,
    };

    setSaving(true);

    try {
      const url = editingItem
        ? `/api/items/${editingItem.id}`
        : "/api/items";

      const response = await fetch(url, {
        method: editingItem ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error ?? "Could not save this item.",
        );
      }

      const saved = result.item as InventoryItem;

      if (editingItem) {
        setItems((current) =>
          current.map((item) =>
            item.id === editingItem.id
              ? { ...item, ...saved }
              : item,
          ),
        );
      } else {
        setItems((current) =>
          [...current, saved].sort(
            (a, b) =>
              Number(b.active) - Number(a.active) ||
              a.name.localeCompare(b.name),
          ),
        );
      }

      setModalOpen(false);

      setNotice(
        editingItem
          ? "Item details updated successfully."
          : "New item added to inventory.",
      );
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Something went wrong while saving.",
      );
    } finally {
      setSaving(false);
    }
  }

  // Archive or reactivate an item
  async function toggleActive(item: InventoryItem) {
    setNotice("");
    setError("");
    setChangingId(item.id);

    try {
      const response = await fetch(
        `/api/items/${item.id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            active: !item.active,
          }),
        },
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error ?? "Could not update item status.",
        );
      }

      setItems((current) =>
        current.map((row) =>
          row.id === item.id
            ? { ...row, active: result.active }
            : row,
        ),
      );

      setNotice(
        result.active
          ? `${item.name} is active again.`
          : `${item.name} was archived.`,
      );
    } catch (toggleError) {
      setError(
        toggleError instanceof Error
          ? toggleError.message
          : "Could not change item status.",
      );
    } finally {
      setChangingId(null);
    }
  }

  // Permanently delete an item
  async function permanentlyDeleteItem(item: InventoryItem) {
    setDeletingId(item.id);

    try {
      const response = await fetch(
        `/api/items/${item.id}`,
        {
          method: "DELETE",
        },
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error ?? "Could not delete this item.",
        );
      }

      setItems((current) =>
        current.filter((row) => row.id !== item.id),
      );

      toast.success(
        `${item.name} was permanently deleted.`,
        {
          toastId: `delete-item-${item.id}`,
        },
      );
    } catch (deleteError) {
      toast.error(
        deleteError instanceof Error
          ? deleteError.message
          : "Could not delete this item.",
        {
          toastId: `delete-item-error-${item.id}`,
        },
      );
    } finally {
      setDeletingId(null);
    }
  }

  // Toastify confirmation
  function deleteItem(item: InventoryItem) {
    toast.info(
      ({ closeToast }) => (
        <div
          className="airdesk-delete-confirm"
          role="alertdialog"
          aria-label={`Confirm deletion of ${item.name}`}
        >
          <div className="airdesk-delete-confirm__heading">
            <span className="airdesk-delete-confirm__icon">
              <CircleAlert size={20} />
            </span>

            <div>
              <strong>Delete &quot;{item.name}&quot;?</strong>
              <p>This action cannot be undone.</p>
            </div>
          </div>

          <p className="airdesk-delete-confirm__message">
            If this item is already used in an invoice,
            deletion will be blocked. Archive it instead
            to preserve sales history.
          </p>

          <div className="airdesk-delete-confirm__actions">
            <button
              type="button"
              className="airdesk-delete-confirm__cancel"
              onClick={() => closeToast()}
            >
              Cancel
            </button>

            <button
              type="button"
              className="airdesk-delete-confirm__delete"
              onClick={() => {
                closeToast();
                void permanentlyDeleteItem(item);
              }}
            >
              <Trash2 size={14} />
              Delete permanently
            </button>
          </div>
        </div>
      ),
      {
        toastId: `confirm-delete-${item.id}`,
        position: "top-center",
        autoClose: false,
        closeOnClick: false,
        closeButton: false,
        draggable: false,
        pauseOnHover: true,
        icon: false,
        className: "airdesk-delete-toast",
      },
    );
  }

  return (
    <div className="inventory-page">
      {/* Page heading */}
      <div className="inventory-heading-row">
        <div>
          <div className="section-kicker">
            PRODUCTS / PARTS / SERVICES
          </div>

          <h2>Inventory overview</h2>

          <p>
            Manage HVAC products, spare parts, materials and services.
          </p>
        </div>

        <button
          type="button"
          className="button-primary inventory-add-button"
          onClick={openCreate}
        >
          <Plus size={15} />
          Add item
        </button>
      </div>

      {/* Success and error messages */}
      {notice && (
        <div className="inventory-message success-message">
          <Check size={15} />
          {notice}

          <button
            type="button"
            onClick={() => setNotice("")}
            aria-label="Dismiss message"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {error && !modalOpen && (
        <div className="inventory-message error-message">
          <CircleAlert size={15} />
          {error}

          <button
            type="button"
            onClick={() => setError("")}
            aria-label="Dismiss error"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Inventory metrics */}
      <section className="inventory-metrics">
        <article className="glass-panel inventory-metric">
          <div className="inventory-metric-top">
            <span>Active catalogue</span>
            <span className="inventory-metric-icon blue">
              <Boxes size={17} />
            </span>
          </div>

          <strong>{activeCount}</strong>
          <small>All active items</small>
        </article>

        <article className="glass-panel inventory-metric">
          <div className="inventory-metric-top">
            <span>Products</span>
            <span className="inventory-metric-icon cyan">
              <Package size={17} />
            </span>
          </div>

          <strong>{productCount}</strong>
          <small>Stock-tracked items</small>
        </article>

        <article className="glass-panel inventory-metric">
          <div className="inventory-metric-top">
            <span>Services</span>
            <span className="inventory-metric-icon violet">
              <Wrench size={17} />
            </span>
          </div>

          <strong>{serviceCount}</strong>
          <small>Non-stock service items</small>
        </article>

        <article className="glass-panel inventory-metric">
          <div className="inventory-metric-top">
            <span>Stock alerts</span>
            <span className="inventory-metric-icon amber">
              <CircleAlert size={17} />
            </span>
          </div>

          <strong>{lowStockCount}</strong>
          <small>At or below reorder level</small>
        </article>
      </section>

      {/* Inventory catalogue */}
      <section className="glass-panel inventory-table-panel">
        <div className="inventory-panel-heading">
          <div>
            <h3>Items catalogue</h3>
            <p>Search, filter and update your product list.</p>
          </div>

          <div className="inventory-total-badge">
            <Tags size={13} />
            {items.length} total items
          </div>
        </div>

        {/* Search and filters */}
        <div className="inventory-toolbar">
          <label className="inventory-search">
            <Search size={16} />

            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by name, SKU or category..."
            />
          </label>

          <div className="inventory-select-wrap">
            <SlidersHorizontal size={14} />

            <select
              value={categoryFilter}
              onChange={(event) =>
                setCategoryFilter(event.target.value)
              }
              aria-label="Filter by category"
            >
              <option value="ALL">All categories</option>

              {categories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>

            <ChevronDown size={13} />
          </div>

          <div className="inventory-select-wrap">
            <select
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(
                  event.target.value as StatusFilter,
                )
              }
              aria-label="Filter by status"
            >
              <option value="ALL">All statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="LOW_STOCK">Low stock</option>
              <option value="OUT_OF_STOCK">Out of stock</option>
              <option value="INACTIVE">Archived</option>
            </select>

            <ChevronDown size={13} />
          </div>
        </div>

        {/* Product and service tabs */}
        <div
          className="inventory-type-tabs"
          role="group"
          aria-label="Filter by item type"
        >
          {(["ALL", "PRODUCT", "SERVICE"] as TypeFilter[]).map(
            (type) => (
              <button
                key={type}
                type="button"
                className={
                  typeFilter === type ? "selected" : ""
                }
                onClick={() => setTypeFilter(type)}
              >
                {type === "ALL"
                  ? "All items"
                  : type === "PRODUCT"
                    ? "Products"
                    : "Services"}
              </button>
            ),
          )}

          <span className="inventory-result-count">
            Showing {filteredItems.length} of {items.length}
          </span>
        </div>

        {/* Inventory table */}
        <div className="table-scroll inventory-table-scroll">
          <table className="data-table inventory-table">
            <thead>
              <tr>
                <th>ITEM</th>
                <th>SKU</th>
                <th>CATEGORY</th>
                <th>STOCK</th>
                <th>SINGLE COST PRICE</th>
                <th>SINGLE SELL PRICE</th>
                <th>TOTAL STOCK VALUE</th>
                <th>STATUS</th>
                <th>ACTION</th>
              </tr>
            </thead>

            <tbody>
              {filteredItems.map((item) => {
                const status = stockStatus(item);

                const singleCostPrice =
                  getSingleCostPrice(item);

                const singleSellPrice =
                  getSingleProductPrice(item);

                const totalStockValue =
                  getTotalStockValue(item);

                return (
                  <tr key={item.id}>
                    {/* Item */}
                    <td>
                      <div className="inventory-item-cell">
                        <span
                          className={`inventory-item-symbol ${
                            item.itemType === "SERVICE"
                              ? "service"
                              : ""
                          }`}
                        >
                          {item.itemType === "SERVICE" ? (
                            <Wrench size={16} />
                          ) : (
                            item.name.slice(0, 1).toUpperCase()
                          )}
                        </span>

                        <span>
                          <strong>{item.name}</strong>

                          <small>
                            {item.itemType === "SERVICE"
                              ? "Service"
                              : item.unit === "sq.inch" &&
                                  item.widthInch != null &&
                                  item.heightInch != null
                                ? `${item.widthInch} × ${item.heightInch} in · ${item.areaSqInch ?? 0} sq.inch`
                                : "Product"}
                          </small>
                        </span>
                      </div>
                    </td>

                    {/* SKU */}
                    <td className="inventory-sku">
                      {item.sku || "—"}
                    </td>

                    {/* Category */}
                    <td>
                      {item.category || "Uncategorized"}
                    </td>

                    {/* Stock */}
                    <td>
                      {item.itemType === "SERVICE" ? (
                        <span className="inventory-no-stock">
                          Not tracked
                        </span>
                      ) : (
                        <span
                          className={`inventory-stock ${status.className}`}
                        >
                          {item.stock.toLocaleString("en-BD")}
                          <small>
                            {item.unit === "sq.inch"
                              ? "pcs"
                              : item.unit}
                          </small>
                        </span>
                      )}
                    </td>

                    {/* Single cost price */}
                    <td>
                      <strong>
                        {currency(singleCostPrice)}
                      </strong>

                      {item.unit === "sq.inch" && (
                        <small className="inventory-price-unit block">
                          Rate: {currency(item.costPrice)} / sq.inch
                        </small>
                      )}
                    </td>

                    {/* Single selling price */}
                    <td className="inventory-price">
                      <strong>
                        {currency(singleSellPrice)}
                      </strong>

                      {item.unit === "sq.inch" && (
                        <small className="inventory-price-unit block">
                          Rate: {currency(item.sellPrice)} / sq.inch
                        </small>
                      )}
                    </td>

                    {/* Total stock value */}
                    <td>
                      {item.itemType === "SERVICE" ? (
                        <span className="inventory-no-stock">
                          Not applicable
                        </span>
                      ) : (
                        <div>
                          <strong className="inventory-price">
                            {currency(totalStockValue)}
                          </strong>

                          <small className="inventory-price-unit block">
                            {item.stock.toLocaleString("en-BD")} ×{" "}
                            {currency(singleSellPrice)}
                          </small>
                        </div>
                      )}
                    </td>

                    {/* Status */}
                    <td>
                      <span
                        className={`inventory-status ${status.className}`}
                      >
                        {status.label}
                      </span>
                    </td>

                    {/* Actions */}
                    <td>
                      <div className="inventory-row-actions">
                        <button
                          type="button"
                          className="inventory-icon-button"
                          onClick={() => openEdit(item)}
                          disabled={deletingId === item.id}
                          aria-label={`Edit ${item.name}`}
                          title="Edit item"
                        >
                          <Pencil size={14} />
                        </button>

                        <button
                          type="button"
                          className={`inventory-icon-button ${
                            item.active
                              ? "archive-action"
                              : "restore-action"
                          }`}
                          onClick={() => toggleActive(item)}
                          disabled={
                            changingId === item.id ||
                            deletingId === item.id
                          }
                          aria-label={
                            item.active
                              ? `Archive ${item.name}`
                              : `Activate ${item.name}`
                          }
                          title={
                            item.active
                              ? "Archive item"
                              : "Activate item"
                          }
                        >
                          {item.active ? (
                            <Archive size={14} />
                          ) : (
                            <Check size={14} />
                          )}
                        </button>

                        <button
                          type="button"
                          className="inventory-icon-button delete-action"
                          onClick={() => deleteItem(item)}
                          disabled={
                            deletingId === item.id ||
                            changingId === item.id
                          }
                          aria-label={`Delete ${item.name}`}
                          title="Delete permanently"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {/* Empty state */}
          {filteredItems.length === 0 && (
            <div className="inventory-empty">
              <PackagePlus size={27} />

              <strong>
                {items.length === 0
                  ? "Your inventory is empty"
                  : "No matching items found"}
              </strong>

              <span>
                {items.length === 0
                  ? "Add your first product or service to get started."
                  : "Try another search or change the filters."}
              </span>

              {items.length === 0 && (
                <button
                  type="button"
                  className="button-primary"
                  onClick={openCreate}
                >
                  <Plus size={14} />
                  Add your first item
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Add and edit modal */}
      {modalOpen && (
        <div
          className="inventory-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              !saving
            ) {
              setModalOpen(false);
            }
          }}
        >
          <section
            className="inventory-modal glass-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="inventory-modal-title"
          >
            <div className="inventory-modal-heading">
              <div>
                <span className="section-kicker">
                  INVENTORY RECORD
                </span>

                <h3 id="inventory-modal-title">
                  {editingItem ? "Edit item" : "Add new item"}
                </h3>

                <p>
                  Enter the item details and pricing below.
                </p>
              </div>

              <button
                type="button"
                className="inventory-icon-button"
                onClick={() => setModalOpen(false)}
                disabled={saving}
                aria-label="Close form"
              >
                <X size={17} />
              </button>
            </div>

            <form
              onSubmit={saveItem}
              className="inventory-form"
            >
              <div className="inventory-form-grid">
                <label className="inventory-field full">
                  <span>
                    Item name <b>*</b>
                  </span>

                  <input
                    autoFocus
                    value={draft.name}
                    onChange={(event) =>
                      updateDraft("name", event.target.value)
                    }
                    placeholder="e.g. 1.5 Ton Split AC"
                    maxLength={180}
                    required
                  />
                </label>

                <label className="inventory-field">
                  <span>
                    Item type <b>*</b>
                  </span>

                  <select
                    value={draft.itemType}
                    onChange={(event) =>
                      updateDraft(
                        "itemType",
                        event.target.value as ItemType,
                      )
                    }
                  >
                    <option value="PRODUCT">
                      Product (stock tracked)
                    </option>

                    <option value="SERVICE">
                      Service (no stock)
                    </option>
                  </select>
                </label>

                <label className="inventory-field">
                  <span>SKU / item code</span>

                  <input
                    value={draft.sku}
                    onChange={(event) =>
                      updateDraft("sku", event.target.value)
                    }
                    placeholder="e.g. AC-15T"
                    maxLength={80}
                  />
                </label>

                <label className="inventory-field">
                  <span>Category</span>

                  <input
                    value={draft.category}
                    onChange={(event) =>
                      updateDraft("category", event.target.value)
                    }
                    placeholder="e.g. Air Conditioner"
                    maxLength={100}
                  />
                </label>

                <label className="inventory-field">
                  <span>Unit / Pricing Unit</span>

                  <select
                    value={
                      unitIsCustom ? "CUSTOM" : draft.unit
                    }
                    onChange={(event) => {
                      const value = event.target.value;

                      const nextUnit =
                        value === "CUSTOM" ? "" : value;

                      updateDraft("unit", nextUnit);

                      if (nextUnit !== "sq.inch") {
                        updateDraft("widthInch", "");
                        updateDraft("heightInch", "");
                      }
                    }}
                  >
                    {UNIT_OPTIONS.map((unit) => (
                      <option
                        key={unit.value}
                        value={unit.value}
                      >
                        {unit.label}
                      </option>
                    ))}

                    <option value="CUSTOM">
                      + Custom Unit
                    </option>
                  </select>
                </label>

                {unitIsCustom && (
                  <label className="inventory-field full">
                    <span>
                      Enter Custom Unit <b>*</b>
                    </span>

                    <input
                      type="text"
                      value={draft.unit}
                      onChange={(event) =>
                        updateDraft("unit", event.target.value)
                      }
                      placeholder="e.g. sq.cm, box, ton"
                      maxLength={30}
                      required
                    />
                  </label>
                )}

                {/* Square-inch dimensions */}
                {usesAreaPricing && (
                  <>
                    <label className="inventory-field">
                      <span>
                        Width (inch) <b>*</b>
                      </span>

                      <input
                        type="number"
                        min="0.01"
                        max="100000"
                        step="0.01"
                        value={draft.widthInch}
                        onChange={(event) =>
                          updateDraft(
                            "widthInch",
                            event.target.value,
                          )
                        }
                        placeholder="e.g. 24"
                        required
                      />
                    </label>

                    <label className="inventory-field">
                      <span>
                        Height (inch) <b>*</b>
                      </span>

                      <input
                        type="number"
                        min="0.01"
                        max="100000"
                        step="0.01"
                        value={draft.heightInch}
                        onChange={(event) =>
                          updateDraft(
                            "heightInch",
                            event.target.value,
                          )
                        }
                        placeholder="e.g. 24"
                        required
                      />
                    </label>

                    <div className="inventory-area-preview full">
                      <div>
                        <span className="inventory-area-label">
                          CALCULATED AREA
                        </span>

                        <strong>
                          {dimensionsAreValid
                            ? calculatedAreaSqInch.toLocaleString(
                                "en-BD",
                                {
                                  maximumFractionDigits: 2,
                                },
                              )
                            : "—"}

                          <small> sq.inch</small>
                        </strong>

                        <span className="inventory-area-formula">
                          {dimensionsAreValid
                            ? `${draft.widthInch} × ${draft.heightInch} inches`
                            : "Enter width and height to calculate area"}
                        </span>
                      </div>

                      {dimensionsAreValid && (
                        <div className="inventory-area-totals">
                          <span>
                            Estimated price per product
                          </span>

                          <strong>
                            {currency(sellPerItem)}
                          </strong>

                          <small>
                            Cost: {currency(costPerItem)}
                          </small>
                        </div>
                      )}
                    </div>
                  </>
                )}

                {/* Cost price */}
                <label className="inventory-field">
                  <span>
                    Cost price (৳ /{" "}
                    {usesAreaPricing ? "sq.inch" : "unit"})
                  </span>

                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={draft.costPrice}
                    onChange={(event) =>
                      updateDraft(
                        "costPrice",
                        event.target.value,
                      )
                    }
                    required
                  />
                </label>

                {/* Selling price */}
                <label className="inventory-field">
                  <span>
                    Selling price (৳ /{" "}
                    {usesAreaPricing ? "sq.inch" : "unit"})
                    <b> *</b>
                  </span>

                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={draft.sellPrice}
                    onChange={(event) =>
                      updateDraft(
                        "sellPrice",
                        event.target.value,
                      )
                    }
                    required
                  />
                </label>

                {/* Stock */}
                {draft.itemType === "PRODUCT" && (
                  <>
                    <label className="inventory-field">
                      <span>Opening stock</span>

                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={draft.stock}
                        onChange={(event) =>
                          updateDraft(
                            "stock",
                            event.target.value,
                          )
                        }
                      />
                    </label>

                    <label className="inventory-field">
                      <span>Low-stock alert at</span>

                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={draft.lowStockAt}
                        onChange={(event) =>
                          updateDraft(
                            "lowStockAt",
                            event.target.value,
                          )
                        }
                      />
                    </label>
                  </>
                )}

                {/* Description */}
                <label className="inventory-field full">
                  <span>Description / notes</span>

                  <textarea
                    value={draft.description}
                    onChange={(event) =>
                      updateDraft(
                        "description",
                        event.target.value,
                      )
                    }
                    placeholder="Optional item details..."
                    rows={3}
                    maxLength={2000}
                  />
                </label>
              </div>

              {draft.itemType === "SERVICE" && (
                <div className="inventory-form-hint">
                  <Wrench size={14} />
                  Services do not use stock quantities and will
                  not reduce inventory during checkout.
                </div>
              )}

              {error && (
                <div className="inventory-form-error">
                  <CircleAlert size={14} />
                  {error}
                </div>
              )}

              <div className="inventory-form-actions">
                <button
                  type="button"
                  className="button-secondary"
                  onClick={() => setModalOpen(false)}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="button-primary"
                  disabled={saving}
                >
                  {saving ? (
                    "Saving..."
                  ) : (
                    <>
                      <Check size={15} />
                      {editingItem
                        ? "Save changes"
                        : "Add item"}
                    </>
                  )}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
