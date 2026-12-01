
import { NextRequest, NextResponse } from "next/server";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { db } from "@/lib/db";

type RouteContext = {
  params: Promise<{ id: string }>;
};

type MaterialRow = RowDataPacket & {
  id: number;
  materialName: string;
  materialCode: string | null;
  category: string | null;
  unit: string;
  currentStock: number;
  minimumStock: number;
  averageCost: number;
  notes: string | null;
  isActive: number;
  createdAt: Date;
  updatedAt: Date;
};

function parseId(value: string): number | null {
  const id = Number(value);

  if (!Number.isSafeInteger(id) || id <= 0) {
    return null;
  }

  return id;
}

function formatMaterial(row: MaterialRow) {
  return {
    ...row,
    id: Number(row.id),
    currentStock: Number(row.currentStock),
    minimumStock: Number(row.minimumStock),
    averageCost: Number(row.averageCost),
    isActive: Boolean(row.isActive),
  };
}

// GET: Retrieve one material
export async function GET(
  request: NextRequest,
  context: RouteContext,
) {
  try {
    const { id: rawId } = await context.params;
    const id = parseId(rawId);

    if (!id) {
      return NextResponse.json(
        { error: "Invalid material ID." },
        { status: 400 },
      );
    }

    const [rows] = await db.execute<MaterialRow[]>(
      `SELECT
        id,
        material_name AS materialName,
        material_code AS materialCode,
        category,
        unit,
        current_stock AS currentStock,
        minimum_stock AS minimumStock,
        average_cost AS averageCost,
        notes,
        is_active AS isActive,
        created_at AS createdAt,
        updated_at AS updatedAt
      FROM materials
      WHERE id = ?
      LIMIT 1`,
      [id],
    );

    if (rows.length === 0) {
      return NextResponse.json(
        { error: "Material not found." },
        { status: 404 },
      );
    }

    return NextResponse.json({
      material: formatMaterial(rows[0]),
    });
  } catch (error) {
    console.error("Could not fetch material:", error);

    return NextResponse.json(
      { error: "Could not load material." },
      { status: 500 },
    );
  }
}

// PUT: Update material information
export async function PUT(
  request: NextRequest,
  context: RouteContext,
) {
  const { id: rawId } = await context.params;
  const id = parseId(rawId);

  if (!id) {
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
      { error: "Invalid material information." },
      { status: 400 },
    );
  }

  const data = body as Record<string, unknown>;

  try {
    const [existingRows] = await db.execute<MaterialRow[]>(
      `SELECT
        id,
        material_name AS materialName,
        material_code AS materialCode,
        category,
        unit,
        current_stock AS currentStock,
        minimum_stock AS minimumStock,
        average_cost AS averageCost,
        notes,
        is_active AS isActive,
        created_at AS createdAt,
        updated_at AS updatedAt
      FROM materials
      WHERE id = ?
      LIMIT 1`,
      [id],
    );

    if (existingRows.length === 0) {
      return NextResponse.json(
        { error: "Material not found." },
        { status: 404 },
      );
    }

    const existing = existingRows[0];

    const materialName =
      data.materialName === undefined
        ? existing.materialName
        : typeof data.materialName === "string"
          ? data.materialName.trim()
          : "";

    const materialCode =
      data.materialCode === undefined
        ? existing.materialCode
        : typeof data.materialCode === "string"
          ? data.materialCode.trim() || null
          : data.materialCode === null
            ? null
            : "";

    const category =
      data.category === undefined
        ? existing.category
        : typeof data.category === "string"
          ? data.category.trim() || null
          : data.category === null
            ? null
            : "";

    const unit =
      data.unit === undefined
        ? existing.unit
        : typeof data.unit === "string"
          ? data.unit.trim()
          : "";

    const notes =
      data.notes === undefined
        ? existing.notes
        : typeof data.notes === "string"
          ? data.notes.trim() || null
          : data.notes === null
            ? null
            : "";

    const minimumStock =
      data.minimumStock === undefined
        ? Number(existing.minimumStock)
        : Number(data.minimumStock);

    const averageCost =
      data.averageCost === undefined
        ? Number(existing.averageCost)
        : Number(data.averageCost);

    const isActive =
      data.isActive === undefined
        ? Boolean(existing.isActive)
        : data.isActive;

    if (!materialName || materialName.length > 150) {
      return NextResponse.json(
        { error: "Material name is required and must be under 150 characters." },
        { status: 400 },
      );
    }

    if (!unit || unit.length > 30) {
      return NextResponse.json(
        { error: "Please enter a valid measurement unit." },
        { status: 400 },
      );
    }

    if (
      (materialCode && materialCode.length > 50) ||
      (category && category.length > 100) ||
      (notes && notes.length > 500)
    ) {
      return NextResponse.json(
        { error: "One or more fields exceed their allowed length." },
        { status: 400 },
      );
    }

    if (
      !Number.isFinite(minimumStock) ||
      !Number.isFinite(averageCost) ||
      minimumStock < 0 ||
      averageCost < 0 ||
      minimumStock > 99999999999.999 ||
      averageCost > 999999999999.99
    ) {
      return NextResponse.json(
        { error: "Stock and cost values must be valid non-negative numbers." },
        { status: 400 },
      );
    }

    if (typeof isActive !== "boolean" && isActive !== 0 && isActive !== 1) {
      return NextResponse.json(
        { error: "Invalid material status." },
        { status: 400 },
      );
    }

    await db.execute<ResultSetHeader>(
      `UPDATE materials
      SET
        material_name = ?,
        material_code = ?,
        category = ?,
        unit = ?,
        minimum_stock = ?,
        average_cost = ?,
        notes = ?,
        is_active = ?
      WHERE id = ?`,
      [
        materialName,
        materialCode,
        category,
        unit,
        minimumStock,
        averageCost,
        notes,
        isActive ? 1 : 0,
        id,
      ],
    );

    const [updatedRows] = await db.execute<MaterialRow[]>(
      `SELECT
        id,
        material_name AS materialName,
        material_code AS materialCode,
        category,
        unit,
        current_stock AS currentStock,
        minimum_stock AS minimumStock,
        average_cost AS averageCost,
        notes,
        is_active AS isActive,
        created_at AS createdAt,
        updated_at AS updatedAt
      FROM materials
      WHERE id = ?
      LIMIT 1`,
      [id],
    );

    return NextResponse.json({
      message: "Material updated successfully.",
      material: formatMaterial(updatedRows[0]),
    });
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "ER_DUP_ENTRY"
    ) {
      return NextResponse.json(
        { error: "This material code is already assigned." },
        { status: 409 },
      );
    }

    console.error("Could not update material:", error);

    return NextResponse.json(
      { error: "Could not update material." },
      { status: 500 },
    );
  }
}

// DELETE: Safely deactivate a material
export async function DELETE(
  request: NextRequest,
  context: RouteContext,
) {
  try {
    const { id: rawId } = await context.params;
    const id = parseId(rawId);

    if (!id) {
      return NextResponse.json(
        { error: "Invalid material ID." },
        { status: 400 },
      );
    }

    const [rows] = await db.execute<RowDataPacket[]>(
      `SELECT id, is_active AS isActive
      FROM materials
      WHERE id = ?
      LIMIT 1`,
      [id],
    );

    if (rows.length === 0) {
      return NextResponse.json(
        { error: "Material not found." },
        { status: 404 },
      );
    }

    if (!Boolean(rows[0].isActive)) {
      return NextResponse.json({
        message: "Material is already inactive.",
      });
    }

    await db.execute<ResultSetHeader>(
      `UPDATE materials
      SET is_active = 0
      WHERE id = ?`,
      [id],
    );

    return NextResponse.json({
      message: "Material deactivated successfully.",
    });
  } catch (error) {
    console.error("Could not deactivate material:", error);

    return NextResponse.json(
      { error: "Could not deactivate material." },
      { status: 500 },
    );
  }
}