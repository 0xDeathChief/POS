import { NextRequest, NextResponse } from "next/server";
import type { ResultSetHeader } from "mysql2";
import { db } from "@/lib/db";
import {
  ItemValidationError,
  parseItemForUpdate,
} from "@/lib/item-validation";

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

  try {
    const item = parseItemForUpdate(body);

    const [result] = await db.execute<ResultSetHeader>(
      `INSERT INTO items (
        name,
        sku,
        item_type,
        category,
        unit,
        width_inch,
        height_inch,
        area_sq_inch,
        description,
        cost_price,
        sell_price,
        stock,
        low_stock_at,
        active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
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
      ],
    );

    return NextResponse.json(
      {
        item: {
          id: Number(result.insertId),
          ...item,
          costPrice: Number(item.costPrice),
          sellPrice: Number(item.sellPrice),
          active: true,
        },
      },
      { status: 201 },
    );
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

    console.error("Could not create item:", error);

    return NextResponse.json(
      { error: "Could not save the item. Check the server logs and try again." },
      { status: 500 },
    );
  }
}
