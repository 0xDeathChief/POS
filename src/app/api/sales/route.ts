
import type { RowDataPacket, ResultSetHeader } from "mysql2";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";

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

const clean = (value: unknown, maxLength: number) =>
  typeof value === "string"
    ? value.trim().slice(0, maxLength)
    : "";

export async function POST(request: Request) {
  const connection = await db.getConnection();
  let transactionStarted = false;

  try {
    const body = await request.json();

    const customerId = body.customerId
      ? Number(body.customerId)
      : null;

    const discount = Math.max(0, Number(body.discount) || 0);
    const paid = Math.max(0, Number(body.paid) || 0);

    const recipient: RecipientInput = body.recipient || {};

    const designation = clean(recipient.designation, 255);
    const company = clean(recipient.company, 255);
    const addressLine1 = clean(recipient.addressLine1, 500);
    const site = clean(recipient.site, 255);
    const addressLine2 = clean(recipient.addressLine2, 500);
    const subject = clean(recipient.subject, 500);

    const combinedAddress = [
      addressLine1,
      addressLine2,
    ].filter(Boolean).join(", ");

    const lines: SaleLineInput[] = Array.isArray(body.lines)
      ? body.lines
      : [];

    if (lines.length === 0) {
      return NextResponse.json(
        { error: "Add at least one item." },
        { status: 400 },
      );
    }

    await connection.beginTransaction();
    transactionStarted = true;

    let subtotal = 0;

    const pricedLines: PricedLine[] = [];

    // Stock is always stored in pieces.
    const quantityMap = new Map<number, number>();

    for (const line of lines) {
      const itemId = Number(line.itemId);
      const quantity = Number(line.quantity);

      if (
        !Number.isInteger(itemId) ||
        itemId <= 0 ||
        !Number.isInteger(quantity) ||
        quantity <= 0
      ) {
        throw new Error("Invalid sale line.");
      }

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
        throw new Error(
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
          throw new Error(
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

      quantityMap.set(
        itemId,
        (quantityMap.get(itemId) || 0) + stockQuantity,
      );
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
        throw new Error(
          `Not enough stock for ${item.name}. Available: ${item.stock} pieces.`,
        );
      }
    }

    if (discount > subtotal) {
      throw new Error("Discount cannot exceed subtotal.");
    }

    const total = Math.max(0, subtotal - discount);
    const status = paid >= total ? "PAID" : "DUE";

    const invoiceNo = `INV-${Date.now()}-${Math.floor(
      Math.random() * 1000,
    ).toString().padStart(3, "0")}`;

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

    // Save invoice items and deduct product stock.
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
        const stockMultiplier =
          line.pricingUnit === "pair" ? 2 : 1;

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
      await connection.rollback();
    }

    const message =
      error instanceof Error
        ? error.message
        : "Could not create sale.";

    console.error("Create sale failed:", error);

    return NextResponse.json(
      { error: message },
      { status: 400 },
    );
  } finally {
    connection.release();
  }
}
