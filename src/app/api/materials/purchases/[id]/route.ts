
import { NextRequest, NextResponse } from "next/server";
import { RowDataPacket, ResultSetHeader } from "mysql2/promise";
import { db } from "@/lib/db";

type PurchaseRow = RowDataPacket & {
  id: number;
  purchaseNo: string;
  supplierName: string | null;
  supplierPhone: string | null;
  purchaseDate: string;
  subtotal: number;
  discount: number;
  totalAmount: number;
  paidAmount: number;
  notes: string | null;
  status: string;
};

type PurchaseLineRow = RowDataPacket & {
  id: number;
  materialId: number;
  materialName: string;
  materialCode: string | null;
  quantity: number;
  unit: string;
  unitCost: number;
  lineTotal: number;
};

type StockRow = RowDataPacket & {
  id: number;
  currentStock: number;
};

type RouteContext = {
  params: Promise<{ id: string }>;
};

// GET: one purchase with all its material lines
export async function GET(
  _request: NextRequest,
  context: RouteContext,
) {
  try {
    const { id: idParam } = await context.params;
    const purchaseId = Number(idParam);

    if (!Number.isInteger(purchaseId) || purchaseId <= 0) {
      return NextResponse.json(
        { message: "Invalid purchase ID." },
        { status: 400 },
      );
    }

    const [purchaseRows] = await db.execute<PurchaseRow[]>(
      `SELECT
        id,
        purchase_no AS purchaseNo,
        supplier_name AS supplierName,
        supplier_phone AS supplierPhone,
        purchase_date AS purchaseDate,
        subtotal,
        discount,
        total_amount AS totalAmount,
        paid_amount AS paidAmount,
        notes,
        status
      FROM material_purchases
      WHERE id = ?
      LIMIT 1`,
      [purchaseId],
    );

    if (purchaseRows.length === 0) {
      return NextResponse.json(
        { message: "Purchase not found." },
        { status: 404 },
      );
    }

    const [lineRows] = await db.execute<PurchaseLineRow[]>(
      `SELECT
        l.id,
        l.material_id AS materialId,
        m.material_name AS materialName,
        m.material_code AS materialCode,
        l.quantity,
        m.unit AS unit,
        l.unit_cost AS unitCost,
        l.line_total AS lineTotal
      FROM material_purchase_lines l
      INNER JOIN materials m ON m.id = l.material_id
      WHERE l.purchase_id = ?
      ORDER BY l.id ASC`,
      [purchaseId],
    );

    const purchase = purchaseRows[0];

    const totalAmount = Number(purchase.totalAmount || 0);
    const paidAmount = Number(purchase.paidAmount || 0);

    return NextResponse.json({
      purchase: {
        ...purchase,
        subtotal: Number(purchase.subtotal || 0),
        discount: Number(purchase.discount || 0),
        totalAmount,
        paidAmount,
        dueAmount: Math.max(0, totalAmount - paidAmount),
        items: lineRows.map((line) => ({
          ...line,
          quantity: Number(line.quantity || 0),
          unitCost: Number(line.unitCost || 0),
          lineTotal: Number(line.lineTotal || 0),
        })),
      },
    });
  } catch (error) {
    console.error("GET purchase details error:", error);

    return NextResponse.json(
      { message: "Could not load purchase details." },
      { status: 500 },
    );
  }
}

// DELETE: reverse stock and delete the purchase
export async function DELETE(
  _request: NextRequest,
  context: RouteContext,
) {
  let connection: Awaited<ReturnType<typeof db.getConnection>> | undefined;

  try {
    const { id: idParam } = await context.params;
    const purchaseId = Number(idParam);

    if (!Number.isInteger(purchaseId) || purchaseId <= 0) {
      return NextResponse.json(
        { message: "Invalid purchase ID." },
        { status: 400 },
      );
    }

    connection = await db.getConnection();
    await connection.beginTransaction();

    const [purchaseRows] = await connection.execute<PurchaseRow[]>(
      `SELECT id, status
       FROM material_purchases
       WHERE id = ?
       FOR UPDATE`,
      [purchaseId],
    );

    if (purchaseRows.length === 0) {
      await connection.rollback();

      return NextResponse.json(
        { message: "Purchase not found." },
        { status: 404 },
      );
    }

    const [lines] = await connection.execute<
      (RowDataPacket & {
        materialId: number;
        quantity: number;
        materialName: string;
      })[]
    >(
      `SELECT
        l.material_id AS materialId,
        l.quantity,
        m.material_name AS materialName
       FROM material_purchase_lines l
       INNER JOIN materials m ON m.id = l.material_id
       WHERE l.purchase_id = ?`,
      [purchaseId],
    );

    // Lock each material and make sure enough stock remains
    // to reverse this purchase safely.
    for (const line of lines) {
      const [stockRows] = await connection.execute<StockRow[]>(
        `SELECT
          id,
          current_stock AS currentStock
         FROM materials
         WHERE id = ?
         FOR UPDATE`,
        [line.materialId],
      );

      if (stockRows.length === 0) {
        throw new Error(
          `Material ${line.materialName} no longer exists.`,
        );
      }

      const currentStock = Number(stockRows[0].currentStock || 0);
      const purchaseQuantity = Number(line.quantity || 0);

      if (currentStock < purchaseQuantity) {
        throw new Error(
          `Cannot delete this purchase. ${line.materialName} has only ${currentStock} in stock, but ${purchaseQuantity} must be reversed. Adjust the stock or resolve the usage first.`,
        );
      }

      await connection.execute<ResultSetHeader>(
        `UPDATE materials
         SET current_stock = current_stock - ?
         WHERE id = ?`,
        [purchaseQuantity, line.materialId],
      );
    }

    // Remove the stock movements created by this purchase.
    await connection.execute<ResultSetHeader>(
      `DELETE FROM material_stock_movements
       WHERE reference_type = 'PURCHASE'
       AND reference_id = ?`,
      [purchaseId],
    );

    // Purchase lines are removed automatically by ON DELETE CASCADE.
    await connection.execute<ResultSetHeader>(
      `DELETE FROM material_purchases WHERE id = ?`,
      [purchaseId],
    );

    await connection.commit();

    return NextResponse.json({
      message: "Purchase deleted and material stock reversed successfully.",
    });
  } catch (error) {
    if (connection) {
      await connection.rollback();
    }

    console.error("DELETE purchase error:", error);

    return NextResponse.json(
      {
        message:
          error instanceof Error
            ? error.message
            : "Could not delete purchase.",
      },
      { status: 400 },
    );
  } finally {
    connection?.release();
  }
}