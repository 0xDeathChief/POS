
import { NextRequest, NextResponse } from "next/server";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { db } from "@/lib/db";

// GET: Fetch active materials
export async function GET(request: NextRequest) {
  try {
    const search = request.nextUrl.searchParams.get("q")?.trim() || "";
    const searchTerm = `%${search}%`;

    const [rows] = await db.execute<RowDataPacket[]>(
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
      WHERE is_active = 1
        AND (
          material_name LIKE ?
          OR material_code LIKE ?
          OR category LIKE ?
        )
      ORDER BY material_name ASC`,
      [searchTerm, searchTerm, searchTerm],
    );

    const materials = rows.map((row) => ({
      ...row,
      id: Number(row.id),
      currentStock: Number(row.currentStock),
      minimumStock: Number(row.minimumStock),
      averageCost: Number(row.averageCost),
      isActive: Boolean(row.isActive),
    }));

    return NextResponse.json({ materials });
  } catch (error) {
    console.error("GET /api/materials:", error);

    return NextResponse.json(
      { error: "Could not load materials." },
      { status: 500 },
    );
  }
}

// POST: Create material
export async function POST(request: NextRequest) {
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

  const materialName =
    typeof data.materialName === "string" ? data.materialName.trim() : "";

  const materialCode =
    typeof data.materialCode === "string"
      ? data.materialCode.trim() || null
      : null;

  const category =
    typeof data.category === "string"
      ? data.category.trim() || null
      : null;

  const unit = typeof data.unit === "string" ? data.unit.trim() : "";

  const notes =
    typeof data.notes === "string" ? data.notes.trim() || null : null;

  const currentStock = Number(data.currentStock ?? 0);
  const minimumStock = Number(data.minimumStock ?? 0);
  const averageCost = Number(data.averageCost ?? 0);

  if (!materialName || materialName.length > 150) {
    return NextResponse.json(
      { error: "Material name is required and must be under 150 characters." },
      { status: 400 },
    );
  }

  if (!unit || unit.length > 30) {
    return NextResponse.json(
      { error: "Please select a valid measurement unit." },
      { status: 400 },
    );
  }

  if (
    !Number.isFinite(currentStock) ||
    !Number.isFinite(minimumStock) ||
    !Number.isFinite(averageCost) ||
    currentStock < 0 ||
    minimumStock < 0 ||
    averageCost < 0
  ) {
    return NextResponse.json(
      { error: "Stock and cost values must be valid non-negative numbers." },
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

  let connection;

  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    const [result] = await connection.execute<ResultSetHeader>(
      `INSERT INTO materials (
        material_name,
        material_code,
        category,
        unit,
        current_stock,
        minimum_stock,
        average_cost,
        notes,
        is_active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [
        materialName,
        materialCode,
        category,
        unit,
        currentStock,
        minimumStock,
        averageCost,
        notes,
      ],
    );

    const materialId = Number(result.insertId);

    if (currentStock > 0) {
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
        ) VALUES (?, 'OPENING', ?, ?, ?, 'OPENING', ?, ?)`,
        [
          materialId,
          currentStock,
          unit,
          averageCost,
          materialId,
          "Initial opening stock",
        ],
      );
    }

    await connection.commit();

    return NextResponse.json(
      {
        message: "Material created successfully.",
        material: {
          id: materialId,
          materialName,
          materialCode,
          category,
          unit,
          currentStock,
          minimumStock,
          averageCost,
          notes,
          isActive: true,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    if (connection) {
      await connection.rollback();
    }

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

    console.error("POST /api/materials:", error);

    return NextResponse.json(
      { error: "Could not save the material. Check the server logs." },
      { status: 500 },
    );
  } finally {
    connection?.release();
  }
}
