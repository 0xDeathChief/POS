import { NextRequest, NextResponse } from "next/server";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { db } from "@/lib/db";
import { ItemValidationError, parseItemForUpdate } from "@/lib/item-validation";

function getId(value: string): number | null {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

async function itemExists(id: number): Promise<boolean> {
  const [rows] = await db.execute<(RowDataPacket & { id: number })[]>(
    "SELECT id FROM items WHERE id = ? LIMIT 1",
    [id],
  );
  return rows.length > 0;
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id: rawId } = await context.params;
  const id = getId(rawId);

  if (!id) {
    return NextResponse.json({ error: "Invalid item ID." }, { status: 400 });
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

  try {
    const item = parseItemForUpdate(body);

    const [result] = await db.execute<ResultSetHeader>(
      `UPDATE items
       SET
         name = ?,
         sku = ?,
         item_type = ?,
         category = ?,
         unit = ?,
         width_inch = ?,
         height_inch = ?,
         area_sq_inch = ?,
         description = ?,
         cost_price = ?,
         sell_price = ?,
         stock = ?,
         low_stock_at = ?
       WHERE id = ?`,
      [
        item.name,
        item.sku,
        item.itemType,
        item.category,
        item.unit,
        item.widthInch,
        item.heightInch,
        item.areaSqInch,
        item.description,
        item.costPrice,
        item.sellPrice,
        item.stock,
        item.lowStockAt,
        id,
      ],
    );

    if (result.affectedRows === 0 && !(await itemExists(id))) {
      return NextResponse.json({ error: "Item not found." }, { status: 404 });
    }

    return NextResponse.json({
      item: {
        id,
        ...item,
        costPrice: Number(item.costPrice),
        sellPrice: Number(item.sellPrice),
      },
    });
  } catch (error) {
    if (error instanceof ItemValidationError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }

    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "ER_DUP_ENTRY"
    ) {
      return NextResponse.json(
        { error: "That SKU is already assigned to another item." },
        { status: 409 },
      );
    }

    console.error("Could not update item:", error);

    return NextResponse.json(
      { error: "Could not update this item." },
      { status: 500 },
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id: rawId } = await context.params;
  const id = getId(rawId);

  if (!id) {
    return NextResponse.json({ error: "Invalid item ID." }, { status: 400 });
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

  if (
    !body ||
    typeof body !== "object" ||
    typeof (body as Record<string, unknown>).active !== "boolean"
  ) {
    return NextResponse.json(
      { error: "An active status is required." },
      { status: 400 },
    );
  }

  try {
    const active = (body as Record<string, unknown>).active as boolean;

    const [result] = await db.execute<ResultSetHeader>(
      "UPDATE items SET active = ? WHERE id = ?",
      [active ? 1 : 0, id],
    );

    if (result.affectedRows === 0 && !(await itemExists(id))) {
      return NextResponse.json({ error: "Item not found." }, { status: 404 });
    }

    return NextResponse.json({ id, active });
  } catch (error) {
    console.error("Could not update item status:", error);

    return NextResponse.json(
      { error: "Could not change this item's status." },
      { status: 500 },
    );
  }
}

// Permanently delete an item only when it is not referenced by sales.

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const itemId = Number(id);

  if (!Number.isInteger(itemId) || itemId <= 0) {
    return NextResponse.json({ message: "Invalid item ID." }, { status: 400 });
  }

  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    // Check whether the item exists.
    const [items] = await connection.execute<RowDataPacket[]>(
      "SELECT id FROM items WHERE id = ? FOR UPDATE",
      [itemId],
    );

    if (items.length === 0) {
      await connection.rollback();

      return NextResponse.json({ message: "Item not found." }, { status: 404 });
    }

    // Disconnect old invoice lines from this inventory item.
    // Historical invoice snapshots remain unchanged.
    await connection.execute(
      "UPDATE sale_lines SET item_id = NULL WHERE item_id = ?",
      [itemId],
    );

    // Permanently delete the inventory item.
    const [result] = await connection.execute<ResultSetHeader>(
      "DELETE FROM items WHERE id = ?",
      [itemId],
    );

    if (result.affectedRows === 0) {
      await connection.rollback();

      return NextResponse.json({ message: "Item not found." }, { status: 404 });
    }

    await connection.commit();

    return NextResponse.json({
      success: true,
      message: "Item permanently deleted. Previous invoices are preserved.",
    });
  } catch (error) {
    await connection.rollback();

    console.error("DELETE ITEM ERROR:", error);

    return NextResponse.json(
      { message: "Failed to delete item." },
      { status: 500 },
    );
  } finally {
    connection.release();
  }
}
