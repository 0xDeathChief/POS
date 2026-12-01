
import type { FormEvent } from "react";
import {
  Check,
  CircleAlert,
  Wrench,
  X,
} from "lucide-react";
import type { InventoryItem } from "./inventory-table";

export type ItemType = "PRODUCT" | "SERVICE";

export type ItemDraft = {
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

export const UNIT_OPTIONS = [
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

type Props = {
  open: boolean;
  editingItem: InventoryItem | null;
  draft: ItemDraft;
  saving: boolean;
  error: string;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onDraftChange: <K extends keyof ItemDraft>(
    key: K,
    value: ItemDraft[K]
  ) => void;
};

const currency = (amount: number) =>
  `৳${amount.toLocaleString("en-BD", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export default function ItemForm({
  open,
  editingItem,
  draft,
  saving,
  error,
  onClose,
  onSubmit,
  onDraftChange,
}: Props) {
  if (!open) return null;

  const unitIsCustom = !UNIT_OPTIONS.some(
    (unit) => unit.value === draft.unit
  );

  const usesAreaPricing = draft.unit === "sq.inch";

  const width = Number(draft.widthInch);
  const height = Number(draft.heightInch);

  const dimensionsAreValid =
    draft.widthInch.trim() !== "" &&
    draft.heightInch.trim() !== "" &&
    Number.isFinite(width) &&
    Number.isFinite(height) &&
    width > 0 &&
    height > 0;

  const calculatedAreaSqInch = dimensionsAreValid
    ? Math.round(width * height * 100) / 100
    : 0;

  const costPerItem =
    calculatedAreaSqInch * (Number(draft.costPrice) || 0);

  const sellPerItem =
    calculatedAreaSqInch * (Number(draft.sellPrice) || 0);

  return (
    <div
      className="inventory-modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (
          event.target === event.currentTarget &&
          !saving
        ) {
          onClose();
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

            <p>Enter the item details and pricing below.</p>
          </div>

          <button
            type="button"
            className="inventory-icon-button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close form"
          >
            <X size={17} />
          </button>
        </div>

        <form onSubmit={onSubmit} className="inventory-form">
          <div className="inventory-form-grid">
            <label className="inventory-field full">
              <span>
                Item name <b>*</b>
              </span>

              <input
                autoFocus
                value={draft.name}
                onChange={(event) =>
                  onDraftChange("name", event.target.value)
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
                  onDraftChange(
                    "itemType",
                    event.target.value as ItemType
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
                  onDraftChange("sku", event.target.value)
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
                  onDraftChange("category", event.target.value)
                }
                placeholder="e.g. Air Conditioner"
                maxLength={100}
              />
            </label>

            <label className="inventory-field">
              <span>Unit / Pricing Unit</span>

              <select
                value={unitIsCustom ? "CUSTOM" : draft.unit}
                onChange={(event) => {
                  const value = event.target.value;
                  const nextUnit =
                    value === "CUSTOM" ? "" : value;

                  onDraftChange("unit", nextUnit);

                  if (nextUnit !== "sq.inch") {
                    onDraftChange("widthInch", "");
                    onDraftChange("heightInch", "");
                  }
                }}
              >
                {UNIT_OPTIONS.map((unit) => (
                  <option key={unit.value} value={unit.value}>
                    {unit.label}
                  </option>
                ))}

                <option value="CUSTOM">+ Custom Unit</option>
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
                    onDraftChange("unit", event.target.value)
                  }
                  placeholder="e.g. sq.cm, box, ton"
                  maxLength={30}
                  required
                />
              </label>
            )}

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
                      onDraftChange("widthInch", event.target.value)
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
                      onDraftChange("heightInch", event.target.value)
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
                            { maximumFractionDigits: 2 }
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
                      <span>Estimated price per VCD</span>
                      <strong>{currency(sellPerItem)}</strong>
                      <small>
                        Cost: {currency(costPerItem)}
                      </small>
                    </div>
                  )}
                </div>
              </>
            )}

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
                  onDraftChange("costPrice", event.target.value)
                }
                required
              />
            </label>

            <label className="inventory-field">
              <span>
                Selling price (৳ /{" "}
                {usesAreaPricing ? "sq.inch" : "unit"}) <b>*</b>
              </span>

              <input
                type="number"
                min="0"
                step="0.01"
                value={draft.sellPrice}
                onChange={(event) =>
                  onDraftChange("sellPrice", event.target.value)
                }
                required
              />
            </label>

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
                      onDraftChange("stock", event.target.value)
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
                      onDraftChange("lowStockAt", event.target.value)
                    }
                  />
                </label>
              </>
            )}

            <label className="inventory-field full">
              <span>Description / notes</span>

              <textarea
                value={draft.description}
                onChange={(event) =>
                  onDraftChange("description", event.target.value)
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
              Services do not use stock quantities and will not
              reduce inventory during checkout.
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
              onClick={onClose}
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
                  {editingItem ? "Save changes" : "Add item"}
                </>
              )}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
