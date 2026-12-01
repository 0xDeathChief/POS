
import {
  Archive,
  Boxes,
  Check,
  ChevronDown,
  Package,
  PackagePlus,
  Pencil,
  Search,
  SlidersHorizontal,
  Tags,
  Trash2,
  Wrench,
} from "lucide-react";

export type InventoryItem = {
  id: number;
  name: string;
  sku: string | null;
  itemType: "PRODUCT" | "SERVICE";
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

export type StatusFilter =
  | "ALL"
  | "ACTIVE"
  | "LOW_STOCK"
  | "OUT_OF_STOCK"
  | "INACTIVE";

export type TypeFilter = "ALL" | "PRODUCT" | "SERVICE";

type Props = {
  items: InventoryItem[];
  filteredItems: InventoryItem[];
  categories: string[];
  search: string;
  typeFilter: TypeFilter;
  statusFilter: StatusFilter;
  categoryFilter: string;
  changingId: number | null;
  deletingId: number | null;
  onSearchChange: (value: string) => void;
  onTypeFilterChange: (value: TypeFilter) => void;
  onStatusFilterChange: (value: StatusFilter) => void;
  onCategoryFilterChange: (value: string) => void;
  onAdd: () => void;
  onEdit: (item: InventoryItem) => void;
  onToggleActive: (item: InventoryItem) => void;
  onDelete: (item: InventoryItem) => void;
};

const currency = (amount: number) =>
  `৳${amount.toLocaleString("en-BD", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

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

export default function InventoryTable({
  items,
  filteredItems,
  categories,
  search,
  typeFilter,
  statusFilter,
  categoryFilter,
  changingId,
  deletingId,
  onSearchChange,
  onTypeFilterChange,
  onStatusFilterChange,
  onCategoryFilterChange,
  onAdd,
  onEdit,
  onToggleActive,
  onDelete,
}: Props) {
  return (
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

      <div className="inventory-toolbar">
        <label className="inventory-search">
          <Search size={16} />

          <input
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Search by name, SKU or category..."
          />
        </label>

        <div className="inventory-select-wrap">
          <SlidersHorizontal size={14} />

          <select
            value={categoryFilter}
            onChange={(event) =>
              onCategoryFilterChange(event.target.value)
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
              onStatusFilterChange(event.target.value as StatusFilter)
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

      <div
        className="inventory-type-tabs"
        role="group"
        aria-label="Filter by item type"
      >
        {(["ALL", "PRODUCT", "SERVICE"] as TypeFilter[]).map((type) => (
          <button
            key={type}
            type="button"
            className={typeFilter === type ? "selected" : ""}
            onClick={() => onTypeFilterChange(type)}
          >
            {type === "ALL"
              ? "All items"
              : type === "PRODUCT"
                ? "Products"
                : "Services"}
          </button>
        ))}

        <span className="inventory-result-count">
          Showing {filteredItems.length} of {items.length}
        </span>
      </div>

      <div className="table-scroll inventory-table-scroll">
        <table className="data-table inventory-table">
          <thead>
            <tr>
              <th>ITEM</th>
              <th>SKU</th>
              <th>CATEGORY</th>
              <th>STOCK</th>
              <th>COST PRICE / UNIT</th>
              <th>SELL PRICE / UNIT</th>
              <th>STATUS</th>
              <th>ACTION</th>
            </tr>
          </thead>

          <tbody>
            {filteredItems.map((item) => {
              const status = stockStatus(item);

              return (
                <tr key={item.id}>
                  <td>
                    <div className="inventory-item-cell">
                      <span
                        className={`inventory-item-symbol ${
                          item.itemType === "SERVICE" ? "service" : ""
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

                  <td className="inventory-sku">
                    {item.sku || "—"}
                  </td>

                  <td>{item.category || "Uncategorized"}</td>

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
                          {item.unit === "sq.inch" ? "pcs" : item.unit}
                        </small>
                      </span>
                    )}
                  </td>

                  <td>
                    {currency(item.costPrice)}
                    {item.unit === "sq.inch" && (
                      <small className="inventory-price-unit">
                        / sq.inch
                      </small>
                    )}
                  </td>

                  <td className="inventory-price">
                    {currency(item.sellPrice)}
                    {item.unit === "sq.inch" && (
                      <small className="inventory-price-unit">
                        / sq.inch
                      </small>
                    )}
                  </td>

                  <td>
                    <span
                      className={`inventory-status ${status.className}`}
                    >
                      {status.label}
                    </span>
                  </td>

                  <td>
                    <div className="inventory-row-actions">
                      <button
                        type="button"
                        className="inventory-icon-button"
                        onClick={() => onEdit(item)}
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
                        onClick={() => onToggleActive(item)}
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
                          item.active ? "Archive item" : "Activate item"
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
                        onClick={() => onDelete(item)}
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
                onClick={onAdd}
              >
                <Package size={14} />
                Add your first item
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
