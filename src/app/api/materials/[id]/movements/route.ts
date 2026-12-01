
import { NextRequest, NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2";
import { db } from "@/lib/db";

type RouteContext = {
  params: Promise<{ id: string }>;
};

function parseId(value: string): number | null {
  const id = Number(value);

  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export async function GET(
  request: NextRequest,
  context: RouteContext,
) {
  try {
    const { id: rawId } = await context.params;
    const materialId = parseId(rawId);

    if (!materialId) {
      return NextResponse.json(
        { error: "Invalid material ID." },
        { status: 400 },
      );
    }

    const params = request.nextUrl.searchParams;

    const page = Math.max(1, Number(params.get("page") || 1));
    const limit = Math.min(
      100,
      Math.max(1, Number(params.get("limit") || 20)),
    );

    const offset = (page - 1) * limit;

    const movementType = params.get("type")?.trim() || "";
    const startDate = params.get("startDate") || "";
    const endDate = params.get("endDate") || "";

    const [materialRows] = await db.execute<RowDataPacket[]>(
      `SELECT
        id,
        material_name AS materialName,
        unit,
        current_stock AS currentStock,
        average_cost AS averageCost
      FROM materials
      WHERE id = ?
      LIMIT 1`,
      [materialId],
    );

    if (materialRows.length === 0) {
      return NextResponse.json(
        { error: "Material not found." },
        { status: 404 },
      );
    }

    const conditions = ["material_id = ?"];
    const values: (string | number)[] = [materialId];

    if (movementType) {
      conditions.push("movement_type = ?");
      values.push(movementType);
    }

    if (startDate) {
      conditions.push("DATE(created_at) >= ?");
      values.push(startDate);
    }

    if (endDate) {
      conditions.push("DATE(created_at) <= ?");
      values.push(endDate);
    }

    const whereClause = conditions.join(" AND ");

    const [countRows] = await db.execute<RowDataPacket[]>(
      `SELECT COUNT(*) AS total
      FROM material_stock_movements
      WHERE ${whereClause}`,
      values,
    );

    const total = Number(countRows[0].total);

    const [movementRows] = await db.execute<RowDataPacket[]>(
      `SELECT
        id,
        movement_type AS movementType,
        quantity,
        unit,
        unit_cost AS unitCost,
        reference_type AS referenceType,
        reference_id AS referenceId,
        notes,
        created_at AS createdAt
      FROM material_stock_movements
      WHERE ${whereClause}
      ORDER BY created_at DESC, id DESC
      LIMIT ? OFFSET ?`,
      [...values, limit, offset],
    );

    const movements = movementRows.map((row) => ({
      ...row,
      id: Number(row.id),
      quantity: Number(row.quantity),
      unitCost: Number(row.unitCost),
      referenceId:
        row.referenceId === null ? null : Number(row.referenceId),
    }));

    return NextResponse.json({
      material: {
        id: Number(materialRows[0].id),
        materialName: materialRows[0].materialName,
        unit: materialRows[0].unit,
        currentStock: Number(materialRows[0].currentStock),
        averageCost: Number(materialRows[0].averageCost),
      },
      movements,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Could not fetch material movements:", error);

    return NextResponse.json(
      { error: "Could not load stock movement history." },
      { status: 500 },
    );
  }
}