
import { NextRequest, NextResponse } from "next/server";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { db } from "@/lib/db";

type RouteContext = {
  params: Promise<{ id: string }>;
};

type MaterialRow = RowDataPacket & {
  id: number;
  materialName: string;
  unit: string;
  currentStock: string | number;
  averageCost: string | number;
  isActive: number;
};

type StockAction = "IN" | "OUT" | "DAMAGE" | "SET";

function parseId(value: string): number | null {
  const id = Number(value);

  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export async function POST(
  request: NextRequest,
  context: RouteContext,
) {
  const { id: rawId } = await context.params;
  const materialId = parseId(rawId);

  if (!materialId) {
    return NextResponse.json(
      { error: "Invalid material ID." },
      { status: 400 },
    );
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON." },
      { status: 400 },
    );
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json(
      { error: "Invalid stock information." },
      { status: 400 },
    );
  }

  const data = body as Record<string, unknown>;

  const action = data.action as StockAction;
  const quantity = Number(data.quantity);
  const unitCost =
    data.unitCost === undefined || data.unitCost === null
      ? null
      : Number(data.unitCost);

  const notes =
    typeof data.notes === "string"
      ? data.notes.trim() || null
      : null;

  const validActions: StockAction[] = [
    "IN",
    "OUT",
    "DAMAGE",
    "SET",
  ];

  if (!validActions.includes(action)) {
    return NextResponse.json(
      { error: "Invalid stock action." },
      { status: 400 },
    );
  }

  if (
    !Number.isFinite(quantity) ||
    quantity < 0 ||
    (action !== "SET" && quantity <= 0) ||
    quantity > 99999999999.999
  ) {
    return NextResponse.json(
      { error: "Please enter a valid stock quantity." },
      { status: 400 },
    );
  }

  if (
    unitCost !== null &&
    (!Number.isFinite(unitCost) ||
      unitCost < 0 ||
      unitCost > 999999999999.99)
  ) {
    return NextResponse.json(
      { error: "Please enter a valid unit cost." },
      { status: 400 },
    );
  }

  if (notes && notes.length > 500) {
    return NextResponse.json(
      { error: "Notes cannot exceed 500 characters." },
      { status: 400 },
    );
  }

  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    // Lock the material row to prevent simultaneous stock updates.
    const [rows] = await connection.execute<MaterialRow[]>(
      `SELECT
        id,
        material_name AS materialName,
        unit,
        current_stock AS currentStock,
        average_cost AS averageCost,
        is_active AS isActive
      FROM materials
      WHERE id = ?
      FOR UPDATE`,
      [materialId],
    );

    if (rows.length === 0) {
      await connection.rollback();

      return NextResponse.json(
        { error: "Material not found." },
        { status: 404 },
      );
    }

    const material = rows[0];

    if (!Boolean(material.isActive)) {
      await connection.rollback();

      return NextResponse.json(
        { error: "Cannot adjust stock for an inactive material." },
        { status: 400 },
      );
    }

    const oldStock = Number(material.currentStock);
    const oldAverageCost = Number(material.averageCost);

    let newStock = oldStock;
    let movementType = "";
    let movementQuantity = 0;
    let newAverageCost = oldAverageCost;

    if (action === "IN") {
      newStock = oldStock + quantity;
      movementType = "ADJUSTMENT_IN";
      movementQuantity = quantity;

      // Update weighted average cost when a new unit cost is supplied.
      if (unitCost !== null) {
        newAverageCost =
          newStock > 0
            ? (oldStock * oldAverageCost + quantity * unitCost) /
              newStock
            : unitCost;
      }
    }

    if (action === "OUT") {
      newStock = oldStock - quantity;
      movementType = "ADJUSTMENT_OUT";
      movementQuantity = quantity;
    }

    if (action === "DAMAGE") {
      newStock = oldStock - quantity;
      movementType = "DAMAGE";
      movementQuantity = quantity;
    }

    if (action === "SET") {
      newStock = quantity;

      const difference = newStock - oldStock;

      if (difference > 0) {
        movementType = "ADJUSTMENT_IN";
      } else if (difference < 0) {
        movementType = "ADJUSTMENT_OUT";
      }

      movementQuantity = Math.abs(difference);
    }

    if (newStock < -0.0005) {
      await connection.rollback();

      return NextResponse.json(
        {
          error: `Insufficient stock. Available stock: ${oldStock} ${material.unit}.`,
        },
        { status: 400 },
      );
    }

    // Avoid recording a movement if physical stock is unchanged.
    if (movementQuantity === 0) {
      await connection.rollback();

      return NextResponse.json(
        { error: "The new stock quantity is the same as the current stock." },
        { status: 400 },
      );
    }

    // Update material stock and average cost.
    await connection.execute<ResultSetHeader>(
      `UPDATE materials
      SET
        current_stock = ?,
        average_cost = ?
      WHERE id = ?`,
      [newStock, newAverageCost, materialId],
    );

    // Record stock movement history.
    await connection.execute<ResultSetHeader>(
      `INSERT INTO material_stock_movements (
        material_id,
        movement_type,
        quantity,
        unit,
        unit_cost,
        reference_type,
        reference_id,
        notes
      ) VALUES (?, ?, ?, ?, ?, 'MANUAL', NULL, ?)`,
      [
        materialId,
        movementType,
        movementQuantity,
        material.unit,
        unitCost ?? oldAverageCost,
        notes,
      ],
    );

    await connection.commit();

    return NextResponse.json({
      message: "Material stock updated successfully.",
      material: {
        id: materialId,
        materialName: material.materialName,
        unit: material.unit,
        previousStock: oldStock,
        currentStock: newStock,
        averageCost: Number(newAverageCost.toFixed(2)),
      },
      movement: {
        type: movementType,
        quantity: movementQuantity,
        notes,
      },
    });
  } catch (error) {
    await connection.rollback();

    console.error("Could not adjust material stock:", error);

    return NextResponse.json(
      { error: "Could not update material stock." },
      { status: 500 },
    );
  } finally {
    connection.release();
  }
}