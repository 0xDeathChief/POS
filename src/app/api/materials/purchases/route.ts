
import { NextRequest, NextResponse } from "next/server";
import type { RowDataPacket, ResultSetHeader } from "mysql2/promise";
import { db } from "@/lib/db";

type MaterialRow = RowDataPacket & {
  id: number;
  material_name: string;
  unit: string;
  current_stock: number | string;
  average_cost: number | string;
  is_active: number;
};

type PurchaseItem = {
  materialId: number;
  quantity: number;
  unitCost: number;
};

type PurchaseBody = {
  supplierName?: string;
  supplierPhone?: string;
  purchaseDate?: string;
  discount?: number;
  paidAmount?: number;
  notes?: string;
  items?: PurchaseItem[];
};

type PurchaseConnection = Awaited<ReturnType<typeof db.getConnection>>;

const roundMoney = (value: number) =>
  Math.round((value + Number.EPSILON) * 100) / 100;

const roundQuantity = (value: number) =>
  Math.round((value + Number.EPSILON) * 1000) / 1000;

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);

  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

// GET: Purchase history
export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;

    const search = (params.get("q") || "").trim();
    const page = Math.max(1, Number(params.get("page")) || 1);
    const limit = Math.min(
      100,
      Math.max(1, Number(params.get("limit")) || 20)
    );

    const offset = (page - 1) * limit;
    const searchValue = `%${search}%`;

    const [purchases] = await db.execute<RowDataPacket[]>(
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
        p.notes,
        p.status,
        p.created_at AS createdAt,
        COUNT(l.id) AS itemCount
      FROM material_purchases p
      LEFT JOIN material_purchase_lines l
        ON l.purchase_id = p.id
      WHERE
        ? = ''
        OR p.purchase_no LIKE ?
        OR p.supplier_name LIKE ?
        OR p.supplier_phone LIKE ?
      GROUP BY p.id
      ORDER BY p.id DESC
      LIMIT ? OFFSET ?`,
      [
        search,
        searchValue,
        searchValue,
        searchValue,
        limit,
        offset,
      ]
    );

    const [countRows] = await db.execute<RowDataPacket[]>(
      `SELECT COUNT(*) AS total
       FROM material_purchases
       WHERE
         ? = ''
         OR purchase_no LIKE ?
         OR supplier_name LIKE ?
         OR supplier_phone LIKE ?`,
      [search, searchValue, searchValue, searchValue]
    );

    const total = Number(countRows[0]?.total || 0);

    return NextResponse.json({
      purchases,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Purchase GET error:", error);

    return NextResponse.json(
      { message: "Failed to load purchases." },
      { status: 500 }
    );
  }
}

// POST: Create a purchase and update material stock
export async function POST(request: NextRequest) {
  let connection: PurchaseConnection | undefined;
  let transactionStarted = false;

  try {
    const body = (await request.json()) as PurchaseBody;

    const supplierName = String(body.supplierName || "").trim();
    const supplierPhone = String(body.supplierPhone || "").trim();
    const purchaseDate = String(body.purchaseDate || "").trim();
    const notes = String(body.notes || "").trim();

    const discount = Number(body.discount ?? 0);
    const paidAmount = Number(body.paidAmount ?? 0);

    if (!validDate(purchaseDate)) {
      return NextResponse.json(
        { message: "Invalid purchase date." },
        { status: 400 }
      );
    }

    if (
      supplierName.length > 150 ||
      supplierPhone.length > 30 ||
      notes.length > 500
    ) {
      return NextResponse.json(
        { message: "Supplier details or notes are too long." },
        { status: 400 }
      );
    }

    if (!Number.isFinite(discount) || discount < 0) {
      return NextResponse.json(
        { message: "Invalid discount amount." },
        { status: 400 }
      );
    }

    if (!Number.isFinite(paidAmount) || paidAmount < 0) {
      return NextResponse.json(
        { message: "Invalid paid amount." },
        { status: 400 }
      );
    }

    if (!Array.isArray(body.items) || body.items.length === 0) {
      return NextResponse.json(
        { message: "Please add at least one material." },
        { status: 400 }
      );
    }

    const items: PurchaseItem[] = [];
    const materialIds = new Set<number>();

    for (const item of body.items) {
      const materialId = Number(item.materialId);
      const quantity = Number(item.quantity);
      const unitCost = Number(item.unitCost);

      if (
        !Number.isInteger(materialId) ||
        materialId <= 0 ||
        !Number.isFinite(quantity) ||
        quantity <= 0 ||
        !Number.isFinite(unitCost) ||
        unitCost < 0
      ) {
        return NextResponse.json(
          { message: "Please check material quantities and costs." },
          { status: 400 }
        );
      }

      if (materialIds.has(materialId)) {
        return NextResponse.json(
          { message: "Duplicate materials are not allowed in one purchase." },
          { status: 400 }
        );
      }

      materialIds.add(materialId);

      items.push({
        materialId,
        quantity: roundQuantity(quantity),
        unitCost: roundMoney(unitCost),
      });
    }

    const subtotal = roundMoney(
      items.reduce(
        (total, item) => total + item.quantity * item.unitCost,
        0
      )
    );

    if (discount > subtotal) {
      return NextResponse.json(
        { message: "Discount cannot exceed subtotal." },
        { status: 400 }
      );
    }

    const totalAmount = roundMoney(subtotal - discount);

    if (paidAmount > totalAmount) {
      return NextResponse.json(
        { message: "Paid amount cannot exceed total amount." },
        { status: 400 }
      );
    }

    connection = await db.getConnection();

    await connection.beginTransaction();
    transactionStarted = true;

    const purchaseNo =
      `MP-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;

    const [purchaseResult] = await connection.execute<ResultSetHeader>(
      `INSERT INTO material_purchases (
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
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'RECEIVED')`,
      [
        purchaseNo,
        supplierName || null,
        supplierPhone || null,
        purchaseDate,
        subtotal,
        discount,
        totalAmount,
        roundMoney(paidAmount),
        notes || null,
      ]
    );

    const purchaseId = purchaseResult.insertId;

    for (const item of items) {
      const [materialRows] = await connection.execute<MaterialRow[]>(
        `SELECT
          id,
          material_name,
          unit,
          current_stock,
          average_cost,
          is_active
        FROM materials
        WHERE id = ?
        FOR UPDATE`,
        [item.materialId]
      );

      const material = materialRows[0];

      if (!material) {
        throw new Error(`Material ID ${item.materialId} not found.`);
      }

      if (Number(material.is_active) !== 1) {
        throw new Error(
          `${material.material_name} is inactive.`
        );
      }

      const oldStock = Number(material.current_stock) || 0;
      const oldAverageCost = Number(material.average_cost) || 0;

      const newStock = roundQuantity(oldStock + item.quantity);

      const newAverageCost =
        newStock > 0
          ? roundMoney(
              (oldStock * oldAverageCost +
                item.quantity * item.unitCost) /
                newStock
            )
          : item.unitCost;

      const lineTotal = roundMoney(
        item.quantity * item.unitCost
      );

      // Save purchase line
      await connection.execute(
        `INSERT INTO material_purchase_lines (
          purchase_id,
          material_id,
          quantity,
          unit_cost,
          line_total
        ) VALUES (?, ?, ?, ?, ?)`,
        [
          purchaseId,
          item.materialId,
          item.quantity,
          item.unitCost,
          lineTotal,
        ]
      );

      // Update material stock and average cost
      await connection.execute(
        `UPDATE materials
         SET current_stock = ?, average_cost = ?
         WHERE id = ?`,
        [newStock, newAverageCost, item.materialId]
      );

      // Record stock movement
      await connection.execute(
        `INSERT INTO material_stock_movements (
          material_id,
          movement_type,
          quantity,
          unit,
          unit_cost,
          reference_type,
          reference_id,
          notes
        ) VALUES (?, 'PURCHASE_IN', ?, ?, ?, 'PURCHASE', ?, ?)`,
        [
          item.materialId,
          item.quantity,
          material.unit,
          item.unitCost,
          purchaseId,
          `Purchase ${purchaseNo}`,
        ]
      );
    }

    await connection.commit();
    transactionStarted = false;

    return NextResponse.json(
      {
        message: "Purchase created successfully.",
        purchase: {
          id: purchaseId,
          purchaseNo,
          supplierName,
          supplierPhone,
          purchaseDate,
          subtotal,
          discount,
          totalAmount,
          paidAmount: roundMoney(paidAmount),
          dueAmount: roundMoney(totalAmount - paidAmount),
          status: "RECEIVED",
        },
      },
      { status: 201 }
    );
  } catch (error) {
    if (connection && transactionStarted) {
      await connection.rollback();
    }

    console.error("Purchase POST error:", error);

    const message =
      error instanceof Error
        ? error.message
        : "Failed to create purchase.";

    return NextResponse.json(
      { message },
      { status: 500 }
    );
  } finally {
    connection?.release();
  }
}
