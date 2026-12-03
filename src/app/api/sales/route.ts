import type { RowDataPacket, ResultSetHeader } from "mysql2";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { protectBrowserMutation } from "@/lib/api-security";

type SaleLineInput = {
  itemId: number;
  quantity: number;
};

type RecipientInput = {
  designation?: string;
  company?: string;
  addressLine1?: string;
  site?: string;
  addressLine2?: string;
  subject?: string;
};

type SaleRequestBody = {
  customerId?: unknown;
  discount?: unknown;
  paid?: unknown;
  recipient?: unknown;
  lines?: unknown;
};

type ItemRow = RowDataPacket & {
  id: number;
  name: string;
  sellPrice: string | number;
  stock: number;
  itemType: "PRODUCT" | "SERVICE";
  unit: string;
  widthInch: string | number | null;
  heightInch: string | number | null;
  areaSqInch: string | number | null;
};

type PricedLine = {
  id: number;
  name: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  pricingUnit: string;
  ratePerUnit: number;
  widthInch: number | null;
  heightInch: number | null;
  areaSqInch: number | null;
  itemType: "PRODUCT" | "SERVICE";
};

class SaleValidationError extends Error {}

const MAX_SALE_LINES = 100;
const MAX_QUANTITY = 1000000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function clean(value: unknown, maxLength: number): string {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function readAmount(value: unknown, fieldName: string): number {
  const amount = Number(value ?? 0);

  if (!Number.isFinite(amount) || amount < 0) {
    throw new SaleValidationError(
      `${fieldName} must be a valid non-negative amount.`,
    );
  }

  return amount;
}

function readSaleLines(value: unknown): SaleLineInput[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new SaleValidationError("Add at least one item.");
  }

  if (value.length > MAX_SALE_LINES) {
    throw new SaleValidationError(
      `A sale cannot contain more than ${MAX_SALE_LINES} lines.`,
    );
  }

  const lines: SaleLineInput[] = [];

  for (const entry of value) {
    if (!isRecord(entry)) {
      throw new SaleValidationError("Invalid sale line.");
    }

    const itemId = Number(entry.itemId);
    const quantity = Number(entry.quantity);

    if (
      !Number.isSafeInteger(itemId) ||
      itemId <= 0 ||
      !Number.isSafeInteger(quantity) ||
      quantity <= 0 ||
      quantity > MAX_QUANTITY
    ) {
      throw new SaleValidationError("Invalid sale line.");
    }

    lines.push({ itemId, quantity });
  }

  return lines;
}

function readRecipient(value: unknown): RecipientInput {
  if (value === undefined || value === null) {
    return {};
  }

  if (!isRecord(value)) {
    throw new SaleValidationError("Invalid recipient information.");
  }

  return {
    designation: clean(value.designation, 255),
    company: clean(value.company, 255),
    addressLine1: clean(value.addressLine1, 500),
    site: clean(value.site, 255),
    addressLine2: clean(value.addressLine2, 500),
    subject: clean(value.subject, 500),
  };
}

export async function POST(request: Request) {
  const securityResponse = protectBrowserMutation(request);

  if (securityResponse) {
    return securityResponse;
  }

  let body: SaleRequestBody;

  try {
    const parsedBody: unknown = await request.json();

    if (!isRecord(parsedBody)) {
      throw new SaleValidationError("Invalid request body.");
    }

    body = parsedBody as SaleRequestBody;
  } catch (error) {
    if (error instanceof SaleValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 },
    );
  }

  let customerId: number | null = null;

  if (
    body.customerId !== undefined &&
    body.customerId !== null &&
    body.customerId !== ""
  ) {
    const parsedCustomerId = Number(body.customerId);

    if (!Number.isSafeInteger(parsedCustomerId) || parsedCustomerId <= 0) {
      return NextResponse.json({ error: "Invalid customer." }, { status: 400 });
    }

    customerId = parsedCustomerId;
  }

  let discount: number;
  let paid: number;
  let lines: SaleLineInput[];
  let recipient: RecipientInput;

  try {
    discount = readAmount(body.discount, "Discount");
    paid = readAmount(body.paid, "Paid amount");
    lines = readSaleLines(body.lines);
    recipient = readRecipient(body.recipient);
  } catch (error) {
    const message =
      error instanceof SaleValidationError
        ? error.message
        : "Invalid sale information.";

    return NextResponse.json({ error: message }, { status: 400 });
  }

  const designation = clean(recipient.designation, 255);
  const company = clean(recipient.company, 255);
  const addressLine1 = clean(recipient.addressLine1, 500);
  const site = clean(recipient.site, 255);
  const addressLine2 = clean(recipient.addressLine2, 500);
  const subject = clean(recipient.subject, 500);

  const combinedAddress = [addressLine1, addressLine2]
    .filter(Boolean)
    .join(", ");

  let connection;

  try {
    connection = await db.getConnection();
  } catch {
    return NextResponse.json(
      { error: "Could not connect to the database." },
      { status: 500 },
    );
  }

  let transactionStarted = false;

  try {
    await connection.beginTransaction();
    transactionStarted = true;

    let subtotal = 0;

    const pricedLines: PricedLine[] = [];

    // Inventory quantities are stored in pieces.
    const quantityMap = new Map<number, number>();

    for (const line of lines) {
      const itemId = line.itemId;
      const quantity = line.quantity;

      const [rows] = await connection.execute<ItemRow[]>(
        `SELECT
          id,
          name,
          sell_price AS sellPrice,
          stock,
          item_type AS itemType,
          unit,
          width_inch AS widthInch,
          height_inch AS heightInch,
          area_sq_inch AS areaSqInch
        FROM items
        WHERE id = ? AND active = 1
        LIMIT 1
        FOR UPDATE`,
        [itemId],
      );

      const item = rows[0];

      if (!item) {
        throw new SaleValidationError(
          "One of the selected items is no longer available.",
        );
      }

      const pricingUnit = String(item.unit || "pcs")
        .trim()
        .toLowerCase();

      const isSquareInch = pricingUnit === "sq.inch";
      const isSquareFoot = pricingUnit === "sq.ft";
      const isPair = pricingUnit === "pair";

      const ratePerUnit = Number(item.sellPrice);

      if (!Number.isFinite(ratePerUnit) || ratePerUnit < 0) {
        throw new SaleValidationError(`Invalid price for ${item.name}.`);
      }

      let widthInch: number | null = null;
      let heightInch: number | null = null;
      let areaSqInch: number | null = null;
      let unitPrice = ratePerUnit;

      // Square-inch and square-foot pricing.
      if (isSquareInch || isSquareFoot) {
        widthInch = Number(item.widthInch);
        heightInch = Number(item.heightInch);

        if (
          !Number.isFinite(widthInch) ||
          !Number.isFinite(heightInch) ||
          widthInch <= 0 ||
          heightInch <= 0
        ) {
          throw new SaleValidationError(
            `Dimensions are missing for ${item.name}.`,
          );
        }

        areaSqInch = widthInch * heightInch;

        if (isSquareInch) {
          unitPrice = ratePerUnit * areaSqInch;
        } else {
          const areaSqFt = areaSqInch / 144;
          unitPrice = ratePerUnit * areaSqFt;
        }

        unitPrice = Number(unitPrice.toFixed(2));
      }

      const lineTotal = Number((unitPrice * quantity).toFixed(2));

      if (
        !Number.isFinite(lineTotal) ||
        !Number.isFinite(subtotal + lineTotal)
      ) {
        throw new SaleValidationError("Sale amount is too large.");
      }

      subtotal += lineTotal;

      pricedLines.push({
        id: item.id,
        name: item.name,
        quantity,
        unitPrice,
        lineTotal,
        pricingUnit,
        ratePerUnit,
        widthInch,
        heightInch,
        areaSqInch,
        itemType: item.itemType,
      });

      // Convert pair quantity to pieces for inventory.
      const stockQuantity = quantity * (isPair ? 2 : 1);

      if (!Number.isSafeInteger(stockQuantity)) {
        throw new SaleValidationError("Sale quantity is too large.");
      }

      quantityMap.set(itemId, (quantityMap.get(itemId) || 0) + stockQuantity);
    }

    // Check available stock in pieces.
    for (const [itemId, totalQuantity] of quantityMap) {
      const [rows] = await connection.execute<ItemRow[]>(
        `SELECT
          id,
          name,
          stock,
          item_type AS itemType,
          unit
         FROM items
         WHERE id = ?
         LIMIT 1
         FOR UPDATE`,
        [itemId],
      );

      const item = rows[0];

      if (
        item &&
        item.itemType === "PRODUCT" &&
        Number(item.stock) < totalQuantity
      ) {
        throw new SaleValidationError(
          `Not enough stock for ${item.name}. Available: ${item.stock} pieces.`,
        );
      }
    }

    if (discount > subtotal) {
      throw new SaleValidationError("Discount cannot exceed subtotal.");
    }

    const total = Math.max(0, subtotal - discount);
    const status = paid >= total ? "PAID" : "DUE";

    const invoiceNo = `INV-${Date.now()}-${Math.floor(Math.random() * 1000)
      .toString()
      .padStart(3, "0")}`;

    const [saleResult] = await connection.execute<ResultSetHeader>(
      `INSERT INTO sales (
        invoice_no,
        customer_id,
        subtotal,
        discount,
        total,
        paid,
        status,
        recipient_label,
        recipient_designation,
        recipient_company,
        recipient_address_line1,
        recipient_address_line2,
        recipient_address,
        site_name,
        invoice_subject
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        invoiceNo,
        customerId,
        subtotal,
        discount,
        total,
        paid,
        status,
        "To",
        designation || null,
        company || null,
        addressLine1 || null,
        addressLine2 || null,
        combinedAddress || null,
        site || null,
        subject || null,
      ],
    );

    // Save invoice lines and deduct product stock.
    for (const line of pricedLines) {
      await connection.execute<ResultSetHeader>(
        `INSERT INTO sale_lines (
          sale_id,
          item_id,
          item_name,
          quantity,
          unit_price,
          line_total,
          pricing_unit,
          rate_per_unit,
          width_inch,
          height_inch,
          area_sq_inch
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          saleResult.insertId,
          line.id,
          line.name,
          line.quantity,
          line.unitPrice,
          line.lineTotal,
          line.pricingUnit,
          line.ratePerUnit,
          line.widthInch,
          line.heightInch,
          line.areaSqInch,
        ],
      );

      if (line.itemType === "PRODUCT") {
        const stockMultiplier = line.pricingUnit === "pair" ? 2 : 1;

        const piecesToDeduct = line.quantity * stockMultiplier;

        await connection.execute(
          `UPDATE items
           SET stock = stock - ?
           WHERE id = ? AND item_type = 'PRODUCT'`,
          [piecesToDeduct, line.id],
        );
      }
    }

    await connection.commit();
    transactionStarted = false;

    return NextResponse.json({
      success: true,
      invoiceNo,
      saleId: saleResult.insertId,
      status,
      subtotal,
      discount,
      total,
      paid,
      due: Math.max(0, total - paid),
    });
  } catch (error) {
    if (transactionStarted) {
      try {
        await connection.rollback();
      } catch {
        // Preserve the original error.
      }
    }

    if (error instanceof SaleValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    console.error("Create sale failed:", error);

    return NextResponse.json(
      { error: "Could not create sale. Please try again." },
      { status: 500 },
    );
  } finally {
    connection.release();
  }
}