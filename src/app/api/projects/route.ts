
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ResultSetHeader, RowDataPacket } from "mysql2/promise";

const PROJECT_STATUSES = [
  "PLANNING",
  "ACTIVE",
  "ON_HOLD",
  "COMPLETED",
  "CANCELLED",
] as const;

interface ProjectRow extends RowDataPacket {
  id: number;
  project_code: string;
  project_name: string;
  customer_id: number | null;
  customer_name: string | null;
  project_manager_id: number | null;
  manager_name: string | null;
  location: string | null;
  start_date: string | null;
  expected_end_date: string | null;
  status: string;
  contract_amount: number;
  estimated_budget: number;
  budget_alert_percent: number;
  created_at: string;
}

// GET: Fetch all projects
export async function GET() {
  try {
    const [projects] = await db.execute<ProjectRow[]>(`
      SELECT
        p.*,
        c.name AS customer_name,
        e.full_name AS manager_name
      FROM projects p
      LEFT JOIN customers c
        ON p.customer_id = c.id
      LEFT JOIN employees e
        ON p.project_manager_id = e.id
      ORDER BY p.created_at DESC
    `);

    return NextResponse.json({
      success: true,
      projects,
    });
  } catch (error) {
    console.error("Get projects error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to fetch projects",
      },
      { status: 500 }
    );
  }
}

// POST: Create a new project
export async function POST(request: NextRequest) {
  let connection;

  try {
    const body = await request.json();

    const {
      projectName,
      customerId,
      location,
      description,
      projectManagerId,
      startDate,
      expectedEndDate,
      status = "PLANNING",
      contractAmount = 0,
      estimatedBudget = 0,
      budgetAlertPercent = 80,
      notes,
    } = body;

    // Required field validation
    if (
      typeof projectName !== "string" ||
      !projectName.trim()
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Project name is required",
        },
        { status: 400 }
      );
    }

    // Status validation
    if (
      !PROJECT_STATUSES.includes(
        status as (typeof PROJECT_STATUSES)[number]
      )
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid project status",
        },
        { status: 400 }
      );
    }

    // Numeric validation
    const contract = Number(contractAmount);
    const budget = Number(estimatedBudget);
    const alertPercent = Number(budgetAlertPercent);

    if (
      !Number.isFinite(contract) ||
      !Number.isFinite(budget) ||
      !Number.isFinite(alertPercent) ||
      contract < 0 ||
      budget < 0 ||
      alertPercent < 0 ||
      alertPercent > 100
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid project financial information",
        },
        { status: 400 }
      );
    }

    // Optional ID validation
    const parseOptionalId = (value: unknown) => {
      if (value === null || value === undefined || value === "") {
        return null;
      }

      const parsed = Number(value);

      if (!Number.isInteger(parsed) || parsed <= 0) {
        return NaN;
      }

      return parsed;
    };

    const customer = parseOptionalId(customerId);
    const manager = parseOptionalId(projectManagerId);

    if (Number.isNaN(customer) || Number.isNaN(manager)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid customer or project manager",
        },
        { status: 400 }
      );
    }

    // Date validation
    const validDate = (value: unknown) => {
      if (value === null || value === undefined || value === "") {
        return null;
      }

      if (
        typeof value !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(value)
      ) {
        return false;
      }

      const date = new Date(`${value}T00:00:00.000Z`);

      return (
        !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value
      )
        ? value
        : false;
    };

    const start = validDate(startDate);
    const end = validDate(expectedEndDate);

    if (start === false || end === false) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid project date",
        },
        { status: 400 }
      );
    }

    if (start && end && end < start) {
      return NextResponse.json(
        {
          success: false,
          message: "Expected end date cannot be before start date",
        },
        { status: 400 }
      );
    }

    connection = await db.getConnection();
    await connection.beginTransaction();

    // Temporary unique code; replaced with PRJ-0001 style code below.
    const temporaryCode = `TMP-${Date.now()}-${Math.floor(
      Math.random() * 1000000
    )}`;

    const [result] = await connection.execute<ResultSetHeader>(
      `
        INSERT INTO projects (
          project_code,
          project_name,
          customer_id,
          location,
          description,
          project_manager_id,
          start_date,
          expected_end_date,
          status,
          contract_amount,
          estimated_budget,
          budget_alert_percent,
          notes
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [
        temporaryCode,
        projectName.trim(),
        customer,
        location?.trim() || null,
        description?.trim() || null,
        manager,
        start,
        end,
        status,
        contract,
        budget,
        alertPercent,
        notes?.trim() || null,
      ]
    );

    const projectId = result.insertId;
    const projectCode = `PRJ-${String(projectId).padStart(4, "0")}`;

    await connection.execute(
      `
        UPDATE projects
        SET project_code = ?
        WHERE id = ?
      `,
      [projectCode, projectId]
    );

    // Record project creation
    await connection.execute(
      `
        INSERT INTO project_activity_logs (
          project_id,
          action,
          entity_type,
          entity_id,
          description
        )
        VALUES (?, ?, ?, ?, ?)
      `,
      [
        projectId,
        "PROJECT_CREATED",
        "PROJECT",
        projectId,
        `Project ${projectCode} was created`,
      ]
    );

    await connection.commit();

    return NextResponse.json(
      {
        success: true,
        message: "Project created successfully",
        project: {
          id: projectId,
          projectCode,
          projectName: projectName.trim(),
          status,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    if (connection) {
      await connection.rollback();
    }

    console.error("Create project error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to create project",
      },
      { status: 500 }
    );
  } finally {
    connection?.release();
  }
}