
import { NextRequest, NextResponse } from "next/server";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { db } from "@/lib/db";

type CustomerRow = RowDataPacket & {
  id: number;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  created_at: string;
};

// GET: Load all customers
export async function GET() {
  try {
    const [rows] = await db.execute<CustomerRow[]>(
      `SELECT id, name, phone, email, address, created_at
       FROM customers
       ORDER BY created_at DESC`
    );

    return NextResponse.json({ customers: rows });
  } catch (error) {
    console.error("Could not load customers:", error);

    return NextResponse.json(
      { error: "Could not load customers." },
      { status: 500 }
    );
  }
}

// POST: Add a new customer
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const name =
      typeof body.name === "string" ? body.name.trim() : "";

    const phone =
      typeof body.phone === "string" ? body.phone.trim() : "";

    const email =
      typeof body.email === "string" ? body.email.trim() : "";

    const address =
      typeof body.address === "string" ? body.address.trim() : "";

    if (!name) {
      return NextResponse.json(
        { error: "Customer name is required." },
        { status: 400 }
      );
    }

    if (name.length > 150 || phone.length > 30 || email.length > 190) {
      return NextResponse.json(
        { error: "One or more fields exceed the allowed length." },
        { status: 400 }
      );
    }

    const [result] = await db.execute<ResultSetHeader>(
      `INSERT INTO customers (name, phone, email, address)
       VALUES (?, ?, ?, ?)`,
      [name, phone || null, email || null, address || null]
    );

    return NextResponse.json(
      {
        message: "Customer added successfully.",
        customerId: result.insertId,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Could not add customer:", error);

    return NextResponse.json(
      { error: "Could not add customer." },
      { status: 500 }
    );
  }
}

// PUT: Update a customer
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const id = Number(body.id);

    const name =
      typeof body.name === "string" ? body.name.trim() : "";

    const phone =
      typeof body.phone === "string" ? body.phone.trim() : "";

    const email =
      typeof body.email === "string" ? body.email.trim() : "";

    const address =
      typeof body.address === "string" ? body.address.trim() : "";

    if (!Number.isInteger(id) || id <= 0 || !name) {
      return NextResponse.json(
        { error: "Valid customer ID and name are required." },
        { status: 400 }
      );
    }

    if (name.length > 150 || phone.length > 30 || email.length > 190) {
      return NextResponse.json(
        { error: "One or more fields exceed the allowed length." },
        { status: 400 }
      );
    }

    const [result] = await db.execute<ResultSetHeader>(
      `UPDATE customers
       SET name = ?, phone = ?, email = ?, address = ?
       WHERE id = ?`,
      [name, phone || null, email || null, address || null, id]
    );

    if (result.affectedRows === 0) {
      return NextResponse.json(
        { error: "Customer not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      message: "Customer updated successfully.",
    });
  } catch (error) {
    console.error("Could not update customer:", error);

    return NextResponse.json(
      { error: "Could not update customer." },
      { status: 500 }
    );
  }
}

// DELETE: Remove a customer
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = Number(searchParams.get("id"));

    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json(
        { error: "Valid customer ID is required." },
        { status: 400 }
      );
    }

    const [result] = await db.execute<ResultSetHeader>(
      "DELETE FROM customers WHERE id = ?",
      [id]
    );

    if (result.affectedRows === 0) {
      return NextResponse.json(
        { error: "Customer not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      message: "Customer deleted successfully.",
    });
  } catch (error) {
    console.error("Could not delete customer:", error);

    return NextResponse.json(
      { error: "Could not delete customer. This customer may be linked to existing sales." },
      { status: 500 }
    );
  }
}
