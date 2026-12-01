
import { NextRequest, NextResponse } from "next/server";
import { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { db } from "@/lib/db";

const validStatuses = [
  "Pending",
  "Scheduled",
  "In Progress",
  "Completed",
  "Cancelled",
];

interface ServiceJobBody {
  id?: number | string;
  customer_id?: number | string;
  service_type?: string;
  equipment?: string;
  problem_description?: string;
  service_address?: string;
  scheduled_date?: string;
  technician?: string;
  labor_cost?: number | string;
  parts_cost?: number | string;
  status?: string;
  notes?: string;
}

function getCosts(body: ServiceJobBody) {
  const laborCost = Number(body.labor_cost ?? 0);
  const partsCost = Number(body.parts_cost ?? 0);

  return {
    laborCost,
    partsCost,
    totalCost: laborCost + partsCost,
  };
}

function getOptionalValue(value?: string) {
  return value?.trim() || null;
}

// GET: Get all service jobs or one service job
export async function GET(request: NextRequest) {
  try {
    const idParam = request.nextUrl.searchParams.get("id");

    if (idParam) {
      const id = Number(idParam);

      if (!Number.isInteger(id) || id <= 0) {
        return NextResponse.json(
          { error: "Invalid service job ID." },
          { status: 400 }
        );
      }

      const [rows] = await db.execute<RowDataPacket[]>(
        `SELECT
          sj.*,
          c.name AS customer_name,
          c.phone AS customer_phone,
          c.address AS customer_address
        FROM service_jobs sj
        LEFT JOIN customers c ON sj.customer_id = c.id
        WHERE sj.id = ?`,
        [id]
      );

      if (rows.length === 0) {
        return NextResponse.json(
          { error: "Service job not found." },
          { status: 404 }
        );
      }

      return NextResponse.json({ job: rows[0] });
    }

    const [rows] = await db.execute<RowDataPacket[]>(
      `SELECT
        sj.*,
        c.name AS customer_name,
        c.phone AS customer_phone,
        c.address AS customer_address
      FROM service_jobs sj
      LEFT JOIN customers c ON sj.customer_id = c.id
      ORDER BY sj.created_at DESC`
    );

    return NextResponse.json({ jobs: rows });
  } catch (error) {
    console.error("GET service jobs error:", error);

    return NextResponse.json(
      { error: "Could not load service jobs." },
      { status: 500 }
    );
  }
}

// POST: Create a new service job
export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as ServiceJobBody;

    const customerId = Number(body.customer_id);
    const serviceType = body.service_type?.trim();
    const status = body.status || "Pending";
    const { laborCost, partsCost, totalCost } = getCosts(body);

    if (!Number.isInteger(customerId) || customerId <= 0) {
      return NextResponse.json(
        { error: "Please select a valid customer." },
        { status: 400 }
      );
    }

    if (!serviceType) {
      return NextResponse.json(
        { error: "Service type is required." },
        { status: 400 }
      );
    }

    if (
      !Number.isFinite(laborCost) ||
      !Number.isFinite(partsCost) ||
      laborCost < 0 ||
      partsCost < 0
    ) {
      return NextResponse.json(
        { error: "Costs must be valid non-negative numbers." },
        { status: 400 }
      );
    }

    if (!validStatuses.includes(status)) {
      return NextResponse.json(
        { error: "Invalid service job status." },
        { status: 400 }
      );
    }

    const [customers] = await db.execute<RowDataPacket[]>(
      "SELECT id FROM customers WHERE id = ?",
      [customerId]
    );

    if (customers.length === 0) {
      return NextResponse.json(
        { error: "Selected customer was not found." },
        { status: 404 }
      );
    }

    const jobNo = `SJ-${Date.now()}`;

    const [result] = await db.execute<ResultSetHeader>(
      `INSERT INTO service_jobs (
        job_no,
        customer_id,
        service_type,
        equipment,
        problem_description,
        service_address,
        scheduled_date,
        technician,
        labor_cost,
        parts_cost,
        total_cost,
        status,
        notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        jobNo,
        customerId,
        serviceType,
        getOptionalValue(body.equipment),
        getOptionalValue(body.problem_description),
        getOptionalValue(body.service_address),
        getOptionalValue(body.scheduled_date),
        getOptionalValue(body.technician),
        laborCost,
        partsCost,
        totalCost,
        status,
        getOptionalValue(body.notes),
      ]
    );

    return NextResponse.json(
      {
        success: true,
        message: "Service job created successfully.",
        id: result.insertId,
        job_no: jobNo,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST service job error:", error);

    return NextResponse.json(
      { error: "Could not create service job." },
      { status: 500 }
    );
  }
}

// PUT: Update a service job
export async function PUT(request: NextRequest) {
  try {
    const body = (await request.json()) as ServiceJobBody;

    const id = Number(body.id);
    const customerId = Number(body.customer_id);
    const serviceType = body.service_type?.trim();
    const status = body.status || "Pending";
    const { laborCost, partsCost, totalCost } = getCosts(body);

    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json(
        { error: "A valid service job ID is required." },
        { status: 400 }
      );
    }

    if (!Number.isInteger(customerId) || customerId <= 0 || !serviceType) {
      return NextResponse.json(
        { error: "Customer and service type are required." },
        { status: 400 }
      );
    }

    if (
      !Number.isFinite(laborCost) ||
      !Number.isFinite(partsCost) ||
      laborCost < 0 ||
      partsCost < 0
    ) {
      return NextResponse.json(
        { error: "Costs must be valid non-negative numbers." },
        { status: 400 }
      );
    }

    if (!validStatuses.includes(status)) {
      return NextResponse.json(
        { error: "Invalid service job status." },
        { status: 400 }
      );
    }

    const [customers] = await db.execute<RowDataPacket[]>(
      "SELECT id FROM customers WHERE id = ?",
      [customerId]
    );

    if (customers.length === 0) {
      return NextResponse.json(
        { error: "Selected customer was not found." },
        { status: 404 }
      );
    }

    const [result] = await db.execute<ResultSetHeader>(
      `UPDATE service_jobs SET
        customer_id = ?,
        service_type = ?,
        equipment = ?,
        problem_description = ?,
        service_address = ?,
        scheduled_date = ?,
        technician = ?,
        labor_cost = ?,
        parts_cost = ?,
        total_cost = ?,
        status = ?,
        notes = ?
      WHERE id = ?`,
      [
        customerId,
        serviceType,
        getOptionalValue(body.equipment),
        getOptionalValue(body.problem_description),
        getOptionalValue(body.service_address),
        getOptionalValue(body.scheduled_date),
        getOptionalValue(body.technician),
        laborCost,
        partsCost,
        totalCost,
        status,
        getOptionalValue(body.notes),
        id,
      ]
    );

    if (result.affectedRows === 0) {
      const [rows] = await db.execute<RowDataPacket[]>(
        "SELECT id FROM service_jobs WHERE id = ?",
        [id]
      );

      if (rows.length === 0) {
        return NextResponse.json(
          { error: "Service job not found." },
          { status: 404 }
        );
      }
    }

    return NextResponse.json({
      success: true,
      message: "Service job updated successfully.",
    });
  } catch (error) {
    console.error("PUT service job error:", error);

    return NextResponse.json(
      { error: "Could not update service job." },
      { status: 500 }
    );
  }
}

// PATCH: Update only the service job status
export async function PATCH(request: NextRequest) {
  try {
    const body = (await request.json()) as ServiceJobBody;

    const id = Number(body.id);
    const status = body.status;

    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json(
        { error: "A valid service job ID is required." },
        { status: 400 }
      );
    }

    if (!status || !validStatuses.includes(status)) {
      return NextResponse.json(
        { error: "Invalid service job status." },
        { status: 400 }
      );
    }

    const [result] = await db.execute<ResultSetHeader>(
      "UPDATE service_jobs SET status = ? WHERE id = ?",
      [status, id]
    );

    if (result.affectedRows === 0) {
      const [rows] = await db.execute<RowDataPacket[]>(
        "SELECT id FROM service_jobs WHERE id = ?",
        [id]
      );

      if (rows.length === 0) {
        return NextResponse.json(
          { error: "Service job not found." },
          { status: 404 }
        );
      }
    }

    return NextResponse.json({
      success: true,
      message: "Service job status updated successfully.",
    });
  } catch (error) {
    console.error("PATCH service job error:", error);

    return NextResponse.json(
      { error: "Could not update service job status." },
      { status: 500 }
    );
  }
}

// DELETE: Delete a service job
export async function DELETE(request: NextRequest) {
  try {
    const id = Number(request.nextUrl.searchParams.get("id"));

    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json(
        { error: "A valid service job ID is required." },
        { status: 400 }
      );
    }

    const [result] = await db.execute<ResultSetHeader>(
      "DELETE FROM service_jobs WHERE id = ?",
      [id]
    );

    if (result.affectedRows === 0) {
      return NextResponse.json(
        { error: "Service job not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Service job deleted successfully.",
    });
  } catch (error) {
    console.error("DELETE service job error:", error);

    return NextResponse.json(
      { error: "Could not delete service job." },
      { status: 500 }
    );
  }
}
