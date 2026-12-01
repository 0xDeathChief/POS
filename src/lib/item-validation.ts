
export type ItemType = "PRODUCT" | "SERVICE";

export type ItemInput = {
  name: string;
  sku: string | null;
  itemType: ItemType;
  category: string | null;
  unit: string;
  widthInch: number | null;
  heightInch: number | null;
  areaSqInch: number | null;
  description: string | null;
  costPrice: string;
  sellPrice: string;
  stock: number;
  lowStockAt: number;
};

export class ItemValidationError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "ItemValidationError";
    this.status = status;
  }
}

function parseMoney(value: unknown, label: string): string {
  const amount =
    typeof value === "number" || typeof value === "string"
      ? Number(value)
      : Number.NaN;

  if (
    !Number.isFinite(amount) ||
    amount < 0 ||
    amount > 9_999_999_999.99
  ) {
    throw new ItemValidationError(
      `${label} must be a valid non-negative amount.`,
    );
  }

  if (Math.abs(amount * 100 - Math.round(amount * 100)) > 0.000001) {
    throw new ItemValidationError(
      `${label} cannot have more than 2 decimal places.`,
    );
  }

  return amount.toFixed(2);
}

function parseWholeNumber(
  value: unknown,
  label: string,
  maximum = 1_000_000,
): number {
  const number = Number(value);

  if (
    !Number.isSafeInteger(number) ||
    number < 0 ||
    number > maximum
  ) {
    throw new ItemValidationError(
      `${label} must be a whole number between 0 and ${maximum.toLocaleString()}.`,
    );
  }

  return number;
}

function parseDimension(value: unknown, label: string): number | null {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  const number =
    typeof value === "number" || typeof value === "string"
      ? Number(value)
      : Number.NaN;

  if (!Number.isFinite(number) || number <= 0 || number > 100_000) {
    throw new ItemValidationError(
      `${label} must be greater than 0 and no more than 100,000 inches.`,
    );
  }

  if (Math.abs(number * 100 - Math.round(number * 100)) > 0.000001) {
    throw new ItemValidationError(
      `${label} cannot have more than 2 decimal places.`,
    );
  }

  return Number(number.toFixed(2));
}

export function parseItemForUpdate(body: unknown): ItemInput {
  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body)
  ) {
    throw new ItemValidationError(
      "Request body must be a valid object.",
    );
  }

  const data = body as Record<string, unknown>;

  const name =
    typeof data.name === "string" ? data.name.trim() : "";

  if (!name || name.length > 180) {
    throw new ItemValidationError(
      "Item name is required and must be 180 characters or fewer.",
    );
  }

  const itemType =
    data.itemType === "SERVICE"
      ? "SERVICE"
      : data.itemType === "PRODUCT"
        ? "PRODUCT"
        : null;

  if (!itemType) {
    throw new ItemValidationError(
      "Choose either Product or Service.",
    );
  }

  const skuValue =
    typeof data.sku === "string" ? data.sku.trim() : "";

  const categoryValue =
    typeof data.category === "string" ? data.category.trim() : "";

  const unitValue =
    typeof data.unit === "string" ? data.unit.trim() : "pcs";

  const descriptionValue =
    typeof data.description === "string"
      ? data.description.trim()
      : "";

  if (skuValue.length > 80) {
    throw new ItemValidationError(
      "SKU must be 80 characters or fewer.",
    );
  }

  if (categoryValue.length > 100) {
    throw new ItemValidationError(
      "Category must be 100 characters or fewer.",
    );
  }

  if (!unitValue || unitValue.length > 30) {
    throw new ItemValidationError(
      "Enter a unit (maximum 30 characters).",
    );
  }

  if (descriptionValue.length > 2000) {
    throw new ItemValidationError(
      "Description must be 2,000 characters or fewer.",
    );
  }

  let widthInch: number | null = null;
  let heightInch: number | null = null;
  let areaSqInch: number | null = null;

  // Both area units use dimensions entered in inches.
  if (unitValue === "sq.inch" || unitValue === "sq.ft") {
    widthInch = parseDimension(data.widthInch, "Width");
    heightInch = parseDimension(data.heightInch, "Height");

    if (widthInch === null || heightInch === null) {
      throw new ItemValidationError(
        `Enter both width and height in inches for ${unitValue} pricing.`,
      );
    }

    areaSqInch = Number((widthInch * heightInch).toFixed(2));

    if (
      !Number.isFinite(areaSqInch) ||
      areaSqInch <= 0 ||
      areaSqInch > 9_999_999_999.99
    ) {
      throw new ItemValidationError(
        "The calculated area is invalid or too large.",
      );
    }
  }

  const stock =
    itemType === "SERVICE"
      ? 0
      : parseWholeNumber(data.stock ?? 0, "Stock");

  const lowStockAt =
    itemType === "SERVICE"
      ? 0
      : parseWholeNumber(data.lowStockAt ?? 5, "Low-stock threshold");

  return {
    name,
    sku: skuValue || null,
    itemType,
    category: categoryValue || null,
    unit: unitValue,
    widthInch,
    heightInch,
    areaSqInch,
    description: descriptionValue || null,
    costPrice: parseMoney(data.costPrice ?? 0, "Cost price"),
    sellPrice: parseMoney(data.sellPrice ?? 0, "Selling price"),
    stock,
    lowStockAt,
  };
}
