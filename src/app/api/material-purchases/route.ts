import { NextRequest, NextResponse } from "next/server";
import { randomInt } from "crypto";
import { db } from "@/lib/db";

type PurchaseLineInput = {
  materialId: number;
  quantity: number;
  unitCost: number;
};

type MaterialRow = {
  id: number;
  material_name: string;
  unit: string;
  current_stock: number | string;
  average_cost: number | string;
  is_active: number;
};

function generatePurchaseNo() {
  const date = new Date();
  const datePart = [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("");

  return `MP-${datePart}-${Date.now()}-${randomInt(100, 1000)}`;
}

export async function GET() {
  try {
    const [rows] = await db.execute(
      `SELECT
        p.id,
        p.purchase_no AS purchaseNo,
        p.supplier_name AS supplierName,
        p.supplier_phone AS supplierPhone,
        DATE_FORMAT(p.purchase_date, '%Y-%m-%d') AS purchaseDate,
        p.subtotal,
        p.discount,
        p.total_amount AS totalAmount,
        p.paid_amount AS paidAmount,
        (p.total_amount - p.paid_amount) AS dueAmount,
        p.status,
        p.notes,
        p.created_at AS createdAt,
        COUNT(pl.id) AS itemCount
      FROM material_purchases p
      LEFT JOIN material_purchase_lines pl
        ON pl.purchase_id = p.id
      GROUP BY p.id
      ORDER BY p.id DESC
      LIMIT 100`,
    );

    return NextResponse.json({
      success: true,
      purchases: rows,
    });
  } catch (error) {
    console.error("Material purchase history error:", error);

    return NextResponse.json(
      { error: "Failed to load purchase history." },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  const connection = await db.getConnection();

  try {
    const body = await request.json();

    const {
      supplierName,
      supplierPhone,
      purchaseDate,
      discount = 0,
      paidAmount = 0,
      notes,
      lines,
    } = body as {
      supplierName?: string;
      supplierPhone?: string;
      purchaseDate?: string;
      discount?: number;
      paidAmount?: number;
      notes?: string;
      lines?: PurchaseLineInput[];
    };

    if (!purchaseDate || !/^\d{4}-\d{2}-\d{2}$/.test(purchaseDate)) {
      return NextResponse.json(
        { error: "A valid purchase date is required." },
        { status: 400 },
      );
    }

    if (!Array.isArray(lines) || lines.length === 0) {
      return NextResponse.json(
        { error: "Add at least one material to the purchase." },
        { status: 400 },
      );
    }

    const parsedDiscount = Number(discount);
    const parsedPaid = Number(paidAmount);

    if (
      !Number.isFinite(parsedDiscount) ||
      !Number.isFinite(parsedPaid) ||
      parsedDiscount < 0 ||
      parsedPaid < 0
    ) {
      return NextResponse.json(
        {
          error: "Discount and paid amount must be valid non-negative numbers.",
        },
        { status: 400 },
      );
    }

    const combinedLines = new Map<
      number,
      { quantity: number; unitCost: number }
    >();

    for (const line of lines) {
      const materialId = Number(line.materialId);
      const quantity = Number(line.quantity);
      const unitCost = Number(line.unitCost);

      if (
        !Number.isInteger(materialId) ||
        materialId <= 0 ||
        !Number.isFinite(quantity) ||
        quantity <= 0 ||
        !Number.isFinite(unitCost) ||
        unitCost < 0
      ) {
        return NextResponse.json(
          {
            error: "Each line needs a valid material, quantity, and unit cost.",
          },
          { status: 400 },
        );
      }

      const existing = combinedLines.get(materialId);

      if (existing && existing.unitCost !== unitCost) {
        return NextResponse.json(
          {
            error:
              "The same material cannot have different unit costs in one purchase.",
          },
          { status: 400 },
        );
      }

      combinedLines.set(materialId, {
        quantity: (existing?.quantity || 0) + quantity,
        unitCost,
      });
    }

    const normalizedLines = Array.from(combinedLines.entries()).map(
      ([materialId, line]) => ({
        materialId,
        quantity: line.quantity,
        unitCost: line.unitCost,
        lineTotal: Number((line.quantity * line.unitCost).toFixed(2)),
      }),
    );

    const subtotal = Number(
      normalizedLines.reduce((sum, line) => sum + line.lineTotal, 0).toFixed(2),
    );

    if (parsedDiscount > subtotal) {
      return NextResponse.json(
        { error: "Discount cannot be greater than the subtotal." },
        { status: 400 },
      );
    }

    const totalAmount = Number((subtotal - parsedDiscount).toFixed(2));

    if (parsedPaid > totalAmount) {
      return NextResponse.json(
        { error: "Paid amount cannot be greater than the purchase total." },
        { status: 400 },
      );
    }

    await connection.beginTransaction();

    const purchaseNo = generatePurchaseNo();

    const [purchaseResult] = await connection.execute(
      `INSERT INTO material_purchases
       (
         purchase_no,
         supplier_name,
         supplier_phone,
         purchase_date,
         subtotal,
         discount,
         total_amount,
         paid_amount,
         notes,
         status
       )
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'RECEIVED')`,
      [
        purchaseNo,
        supplierName?.trim() || null,
        supplierPhone?.trim() || null,
        purchaseDate,
        subtotal,
        parsedDiscount,
        totalAmount,
        parsedPaid,
        notes?.trim() || null,
      ],
    );

    const purchaseId = (purchaseResult as { insertId: number }).insertId;

    for (const line of normalizedLines) {
      const [materialRows] = await connection.execute(
        `SELECT id, material_name, unit, current_stock, average_cost, is_active
         FROM materials
         WHERE id = ?
         FOR UPDATE`,
        [line.materialId],
      );

      const materials = materialRows as MaterialRow[];

      if (materials.length === 0 || Number(materials[0].is_active) !== 1) {
        throw new Error(
          `Material ID ${line.materialId} was not found or is inactive.`,
        );
      }

      const material = materials[0];

      const oldStock = Number(material.current_stock);
      const oldAverageCost = Number(material.average_cost);

      const newStock = oldStock + line.quantity;

      const newAverageCost =
        newStock > 0
          ? Number(
              (
                (oldStock * oldAverageCost + line.quantity * line.unitCost) /
                newStock
              ).toFixed(2),
            )
          : line.unitCost;

      await connection.execute(
        `INSERT INTO material_purchase_lines
         (purchase_id, material_id, quantity, unit_cost, line_total)
         VALUES (?, ?, ?, ?, ?)`,
        [
          purchaseId,
          line.materialId,
          line.quantity,
          line.unitCost,
          line.lineTotal,
        ],
      );

      await connection.execute(
        `UPDATE materials
         SET current_stock = ?, average_cost = ?
         WHERE id = ?`,
        [newStock, newAverageCost, line.materialId],
      );

      await connection.execute(
        `INSERT INTO material_stock_movements
         (
           material_id,
           movement_type,
           quantity,
           unit,
           unit_cost,
           reference_type,
           reference_id,
           notes
         )
         VALUES (?, 'PURCHASE', ?, ?, ?, 'PURCHASE', ?, ?)`,
        [
          line.materialId,
          line.quantity,
          material.unit,
          line.unitCost,
          purchaseId,
          `Purchase ${purchaseNo}`,
        ],
      );
    }

    await connection.commit();

    return NextResponse.json(
      {
        success: true,
        message: "Material purchase created successfully.",
        purchaseId,
        purchaseNo,
        subtotal,
        discount: parsedDiscount,
        totalAmount,
        paidAmount: parsedPaid,
        dueAmount: Number((totalAmount - parsedPaid).toFixed(2)),
      },
      { status: 201 },
    );
  } catch (error) {
    await connection.rollback();

    console.error("Material purchase error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to create material purchase.",
      },
      { status: 500 },
    );
  } finally {
    connection.release();
  }
}
