
import type { RowDataPacket } from "mysql2";
import type { ComponentType } from "react";
import { db } from "@/lib/db";
import PosClient from "./pos-client";

export const dynamic = "force-dynamic";

// Database item type
interface ItemRow extends RowDataPacket {
  id: number;
  name: string;
  sku: string | null;
  itemType: "PRODUCT" | "SERVICE";
  category: string | null;
  unit: string | null;
  widthInch: number | string | null;
  heightInch: number | string | null;
  areaSqInch: number | string | null;
  sellPrice: number | string;
  stock: number;
}

// Database customer type
interface CustomerRow extends RowDataPacket {
  id: number;
  name: string;
  phone: string | null;
}

// POS item data
type PosItem = {
  id: number;
  name: string;
  sku: string | null;
  itemType: "PRODUCT" | "SERVICE";
  category: string;
  price: number;
  rate: number;
  unit: string;
  widthInch: number | null;
  heightInch: number | null;
  areaSqInch: number | null;
  stock: number;
};

// POS customer data
type PosCustomer = {
  id: number;
  name: string;
  phone: string | null;
};

const TypedPosClient = PosClient as ComponentType<{
  items: PosItem[];
  customers: PosCustomer[];
}>;

export default async function PosPage() {
  let items: PosItem[] = [];
  let customers: PosCustomer[] = [];

  try {
    // Fetch active products and services
    const [itemRows] = await db.execute<ItemRow[]>(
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
        sell_price AS sellPrice,
        stock
      FROM items
      WHERE active = 1
      ORDER BY item_type, name`
    );

    // Fetch customers
    const [customerRows] = await db.execute<CustomerRow[]>(
      `SELECT
        id,
        name,
        phone
      FROM customers
      ORDER BY name
      LIMIT 500`
    );

    // Format inventory data for POS
    items = itemRows.map((item) => {
      const rate = Number(item.sellPrice);

      const widthInch =
        item.widthInch === null
          ? null
          : Number(item.widthInch);

      const heightInch =
        item.heightInch === null
          ? null
          : Number(item.heightInch);

      const areaSqInch =
        item.areaSqInch === null
          ? null
          : Number(item.areaSqInch);

      const unit = item.unit?.trim().toLowerCase() || "pcs";

      // Calculate selling price per piece or pair
      let price = rate;

      if (unit === "sq.inch" && areaSqInch !== null) {
        price = rate * areaSqInch;
      } else if (unit === "sq.ft" && areaSqInch !== null) {
        price = rate * (areaSqInch / 144);
      }

      return {
        id: Number(item.id),
        name: item.name,
        sku: item.sku,
        itemType: item.itemType,
        category: item.category || "Uncategorized",
        price: Number(price.toFixed(2)),
        rate,
        unit,
        widthInch,
        heightInch,
        areaSqInch,
        stock: Number(item.stock),
      };
    });

    // Format customer data
    customers = customerRows.map((customer) => ({
      id: Number(customer.id),
      name: customer.name,
      phone: customer.phone,
    }));

  } catch (error) {
    console.error("POS database error:", error);

    return (
      <div className="database-notice" role="alert">
        <strong>Could not load POS data.</strong>
        <span>
          Check your MySQL connection and verify the
          items, customers and dimension columns.
        </span>
      </div>
    );
  }

  // Send database data to the client component
  return (
    <TypedPosClient
      items={items}
      customers={customers}
    />
  );
}
