import type { RowDataPacket } from "mysql2";
import { db } from "@/lib/db";
import InventoryClient, { type InventoryItem } from "./inventory-client";
import { AlertTriangle } from "lucide-react";

export const dynamic = "force-dynamic";

type ItemRow = RowDataPacket & {
  id: number;
  name: string;
  sku: string | null;
  itemType: "PRODUCT" | "SERVICE";
  category: string | null;
  unit: string;
  widthInch: string | number | null;
  heightInch: string | number | null;
  areaSqInch: string | number | null;
  description: string | null;
  costPrice: string | number;
  sellPrice: string | number;
  stock: number;
  lowStockAt: number;
  active: number;
};

export default async function InventoryPage() {
  let items: InventoryItem[] = [];
  let databaseError = false;

  try {
    const [rows] = await db.execute<ItemRow[]>(
      `SELECT
        id,
        name,
        sku,
        item_type AS itemType,
        category,
        unit,
        width_inch AS widthInch,
        height_inch AS heightInch,
        area_sq_inch AS areaSqInch,
        description,
        cost_price AS costPrice,
        sell_price AS sellPrice,
        stock,
        low_stock_at AS lowStockAt,
        active
      FROM items
      ORDER BY active DESC, item_type ASC, name ASC
      LIMIT 1000`,
    );

    items = rows.map((row) => ({
      id: Number(row.id),
      name: row.name,
      sku: row.sku,
      itemType: row.itemType,
      category: row.category,
      unit: row.unit || "pcs",
      widthInch: row.widthInch == null ? null : Number(row.widthInch),
      heightInch: row.heightInch == null ? null : Number(row.heightInch),
      areaSqInch: row.areaSqInch == null ? null : Number(row.areaSqInch),
      description: row.description,
      costPrice: Number(row.costPrice),
      sellPrice: Number(row.sellPrice),
      stock: Number(row.stock),
      lowStockAt: Number(row.lowStockAt),
      active: Number(row.active) === 1,
    }));
  } catch (error) {
    console.error("Inventory query failed:", error);
    databaseError = true;
  }

  if (databaseError) {
    return (
      <main className="inventory-page">
        <div className="inventory-database-error glass-panel">
          <span className="inventory-database-error-icon">
            <AlertTriangle size={23} />
          </span>

          <div>
            <h2>Could not load inventory</h2>
            <p>
              Check your MySQL connection and confirm that the item dimensions
              migration has been applied.
            </p>
          </div>
        </div>
      </main>
    );
  }

  return <InventoryClient initialItems={items} />;
}
