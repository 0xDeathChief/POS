
import type { RowDataPacket, ResultSetHeader } from "mysql2";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type InvoiceRow = RowDataPacket & {
  id: number;
  invoiceNo: string;
  customerId: number | null;
  customerName: string | null;
  customerPhone: string | null;
  customerEmail: string | null;
  customerAddress: string | null;
  recipientLabel: string | null;
  recipientDesignation: string | null;
  recipientCompany: string | null;
  recipientAddress: string | null;
  recipientAddressLine1: string | null;
  recipientAddressLine2: string | null;
  siteName: string | null;
  invoiceSubject: string | null;
  invoiceDocumentHtml: string | null;
  subtotal: string | number;
  discount: string | number;
  total: string | number;
  paid: string | number;
  status: string;
  createdAt: Date | string;
};

type InvoiceLineRow = RowDataPacket & {
  id: number;
  itemId: number | null;
  itemName: string;
  quantity: number;
  unitPrice: string | number;
  lineTotal: string | number;
  pricingUnit: string;
  ratePerUnit: string | number;
  widthInch: string | number | null;
  heightInch: string | number | null;
  areaSqInch: string | number | null;
};

const invoiceSelect = `
  SELECT
    s.id,
    s.invoice_no AS invoiceNo,
    s.customer_id AS customerId,
    c.name AS customerName,
    c.phone AS customerPhone,
    c.email AS customerEmail,
    c.address AS customerAddress,
    s.recipient_label AS recipientLabel,
    s.recipient_designation AS recipientDesignation,
    s.recipient_company AS recipientCompany,
    s.recipient_address AS recipientAddress,
    s.recipient_address_line1 AS recipientAddressLine1,
    s.recipient_address_line2 AS recipientAddressLine2,
    s.site_name AS siteName,
    s.invoice_subject AS invoiceSubject,
    s.invoice_document_html AS invoiceDocumentHtml,
    s.subtotal,
    s.discount,
    s.total,
    s.paid,
    s.status,
    s.created_at AS createdAt
  FROM sales s
  LEFT JOIN customers c ON c.id = s.customer_id
`;

// GET: List invoices or retrieve one invoice.
export async function GET(request: NextRequest) {
  try {
    const invoiceNo = request.nextUrl.searchParams
      .get("invoiceNo")
      ?.trim();

    if (!invoiceNo) {
      const [rows] = await db.execute<InvoiceRow[]>(
        `${invoiceSelect}
         ORDER BY s.created_at DESC, s.id DESC`
      );

      return NextResponse.json({
        success: true,
        invoices: rows.map((sale) => ({
          id: sale.id,
          invoiceNo: sale.invoiceNo,
          customer: sale.customerName || "Walk-in Customer",
          customerPhone: sale.customerPhone,
          date: sale.createdAt,
          subtotal: Number(sale.subtotal),
          discount: Number(sale.discount),
          total: Number(sale.total),
          paid: Number(sale.paid),
          due: Math.max(
            0,
            Number(sale.total) - Number(sale.paid)
          ),
          status: sale.status,
        })),
      });
    }

    const [saleRows] = await db.execute<InvoiceRow[]>(
      `${invoiceSelect}
       WHERE s.invoice_no = ?
       LIMIT 1`,
      [invoiceNo]
    );

    const sale = saleRows[0];

    if (!sale) {
      return NextResponse.json(
        { error: "Invoice not found." },
        { status: 404 }
      );
    }

    const [lineRows] = await db.execute<InvoiceLineRow[]>(
      `SELECT
        id,
        item_id AS itemId,
        item_name AS itemName,
        quantity,
        unit_price AS unitPrice,
        line_total AS lineTotal,
        pricing_unit AS pricingUnit,
        rate_per_unit AS ratePerUnit,
        width_inch AS widthInch,
        height_inch AS heightInch,
        area_sq_inch AS areaSqInch
      FROM sale_lines
      WHERE sale_id = ?
      ORDER BY id ASC`,
      [sale.id]
    );

    const due = Math.max(
      0,
      Number(sale.total) - Number(sale.paid)
    );

    return NextResponse.json({
      success: true,
      invoice: {
        id: sale.id,
        invoiceNo: sale.invoiceNo,
        date: sale.createdAt,
        documentHtml: sale.invoiceDocumentHtml || "",

        recipient: {
          label: sale.recipientLabel || "To",
          designation: sale.recipientDesignation || "",
          company:
            sale.recipientCompany ||
            sale.customerName ||
            "Techno HVAC Ltd",
          addressLine1:
            sale.recipientAddressLine1 ||
            sale.recipientAddress ||
            sale.customerAddress ||
            "",
          addressLine2: sale.recipientAddressLine2 || "",
          address: sale.recipientAddress || "",
          site: sale.siteName || "",
          subject: sale.invoiceSubject || "",
        },

        customer: {
          id: sale.customerId,
          name: sale.customerName || "Walk-in Customer",
          phone: sale.customerPhone,
          email: sale.customerEmail,
          address: sale.customerAddress,
        },

        items: lineRows.map((line) => ({
          id: line.id,
          itemId: line.itemId,
          name: line.itemName,
          quantity: Number(line.quantity),
          unitPrice: Number(line.unitPrice),
          lineTotal: Number(line.lineTotal),
          pricingUnit: line.pricingUnit,
          ratePerUnit: Number(line.ratePerUnit),
          widthInch:
            line.widthInch === null
              ? null
              : Number(line.widthInch),
          heightInch:
            line.heightInch === null
              ? null
              : Number(line.heightInch),
          areaSqInch:
            line.areaSqInch === null
              ? null
              : Number(line.areaSqInch),
        })),

        subtotal: Number(sale.subtotal),
        discount: Number(sale.discount),
        total: Number(sale.total),
        paid: Number(sale.paid),
        due,
        status: sale.status,
      },
    });
  } catch (error) {
    console.error("Get invoices failed:", error);

    return NextResponse.json(
      { error: "Could not retrieve invoices." },
      { status: 500 }
    );
  }
}

// PATCH: Save invoice document and recipient information.
export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();

    const invoiceNo =
      typeof body.invoiceNo === "string"
        ? body.invoiceNo.trim()
        : "";

    if (!invoiceNo) {
      return NextResponse.json(
        { error: "Invoice number is required." },
        { status: 400 }
      );
    }

    const [rows] = await db.execute<RowDataPacket[]>(
      "SELECT id FROM sales WHERE invoice_no = ? LIMIT 1",
      [invoiceNo]
    );

    if (!rows.length) {
      return NextResponse.json(
        { error: "Invoice not found." },
        { status: 404 }
      );
    }

    const updates: string[] = [];
    const values: (string | null)[] = [];

    // Recipient designation
    if (typeof body.designation === "string") {
      updates.push("recipient_designation = ?");
      values.push(body.designation.trim() || null);
    }

    // Company name
    if (typeof body.company === "string") {
      updates.push("recipient_company = ?");
      values.push(body.company.trim() || null);
    }

    // New address fields
    if (
      typeof body.addressLine1 === "string" &&
      typeof body.addressLine2 === "string"
    ) {
      const addressLine1 = body.addressLine1.trim();
      const addressLine2 = body.addressLine2.trim();

      updates.push(
        "recipient_address_line1 = ?",
        "recipient_address_line2 = ?",
        "recipient_address = ?"
      );

      values.push(
        addressLine1 || null,
        addressLine2 || null,
        [addressLine1, addressLine2]
          .filter(Boolean)
          .join(", ") || null
      );
    } else if (typeof body.address === "string") {
      // Support the older invoice editor.
      updates.push("recipient_address = ?");
      values.push(body.address.trim() || null);
    }

    // Site
    if (typeof body.site === "string") {
      updates.push("site_name = ?");
      values.push(body.site.trim() || null);
    }

    // Subject
    if (typeof body.subject === "string") {
      updates.push("invoice_subject = ?");
      values.push(body.subject.trim() || null);
    }

    // Invoice document HTML
    if (typeof body.documentHtml === "string") {
      if (body.documentHtml.length > 5_000_000) {
        return NextResponse.json(
          { error: "Invoice document is too large." },
          { status: 413 }
        );
      }

      updates.push("invoice_document_html = ?");
      values.push(body.documentHtml);
    }

    if (updates.length === 0) {
      return NextResponse.json(
        { error: "No invoice details were provided." },
        { status: 400 }
      );
    }

    values.push(invoiceNo);

    await db.execute<ResultSetHeader>(
      `UPDATE sales
       SET ${updates.join(", ")}
       WHERE invoice_no = ?`,
      values
    );

    return NextResponse.json({
      success: true,
      message: "Invoice document saved successfully.",
    });
  } catch (error) {
    console.error("Save invoice failed:", error);

    return NextResponse.json(
      { error: "Could not save invoice." },
      { status: 500 }
    );
  }
}

// DELETE: Permanently delete invoice and restore product stock.
export async function DELETE(request: NextRequest) {
  const invoiceNo = request.nextUrl.searchParams
    .get("invoiceNo")
    ?.trim();

  if (!invoiceNo) {
    return NextResponse.json(
      { error: "Invoice number is required." },
      { status: 400 }
    );
  }

  let connection;

  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    const [sales] = await connection.execute<RowDataPacket[]>(
      `SELECT id
       FROM sales
       WHERE invoice_no = ?
       LIMIT 1
       FOR UPDATE`,
      [invoiceNo]
    );

    if (!sales.length) {
      await connection.rollback();

      return NextResponse.json(
        { error: "Invoice not found." },
        { status: 404 }
      );
    }

    const saleId = Number(sales[0].id);

    const [lines] = await connection.execute<
      (RowDataPacket & {
        itemId: number | null;
        quantity: number;
      })[]
    >(
      `SELECT
        item_id AS itemId,
        quantity
       FROM sale_lines
       WHERE sale_id = ?
       ORDER BY item_id ASC`,
      [saleId]
    );

    // Combine quantities when an item appears more than once.
    const quantities = new Map<number, number>();

    for (const line of lines) {
      const itemId = Number(line.itemId);
      const quantity = Number(line.quantity);

      if (
        line.itemId !== null &&
        Number.isSafeInteger(itemId) &&
        itemId > 0 &&
        Number.isSafeInteger(quantity) &&
        quantity > 0
      ) {
        quantities.set(
          itemId,
          (quantities.get(itemId) || 0) + quantity
        );
      }
    }

    let restoredItems = 0;
    let restoredQuantity = 0;

    // Lock each item before restoring its stock.
    for (const [itemId, quantity] of quantities) {
      const [items] = await connection.execute<
        (RowDataPacket & {
          itemType: string;
        })[]
      >(
        `SELECT item_type AS itemType
         FROM items
         WHERE id = ?
         FOR UPDATE`,
        [itemId]
      );

      if (items.length && items[0].itemType === "PRODUCT") {
        await connection.execute<ResultSetHeader>(
          `UPDATE items
           SET stock = stock + ?
           WHERE id = ?`,
          [quantity, itemId]
        );

        restoredItems += 1;
        restoredQuantity += quantity;
      }
    }

    await connection.execute<ResultSetHeader>(
      "DELETE FROM sale_lines WHERE sale_id = ?",
      [saleId]
    );

    await connection.execute<ResultSetHeader>(
      "DELETE FROM sales WHERE id = ?",
      [saleId]
    );

    await connection.commit();

    return NextResponse.json({
      success: true,
      message: "Invoice permanently deleted.",
      restoredItems,
      restoredQuantity,
    });
  } catch (error) {
    if (connection) {
      await connection.rollback();
    }

    console.error("Delete invoice failed:", error);

    return NextResponse.json(
      { error: "Could not permanently delete invoice." },
      { status: 500 }
    );
  } finally {
    connection?.release();
  }
}
