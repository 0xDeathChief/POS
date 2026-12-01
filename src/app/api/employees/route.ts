
import { NextRequest, NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2";
import { db } from "@/lib/db";

type EmployeeRow = RowDataPacket & {
  id: number;
  employee_code: string;
  full_name: string;
  phone: string;
  email: string | null;
  department: string;
  designation: string;
  joining_date: string | null;
  address: string | null;
  status: "ACTIVE" | "INACTIVE";
  notes: string | null;
  monthly_salary: number;
  daily_salary: number;
  overtime_hourly_rate: number;
  created_at: string;
};

// Get the number of days in the current month in Bangladesh time
function getDaysInCurrentMonth(): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "numeric",
  }).formatToParts(new Date());

  const year = Number(parts.find((part) => part.type === "year")?.value);
  const month = Number(parts.find((part) => part.type === "month")?.value);

  return new Date(year, month, 0).getDate();
}

// GET: Fetch all employees
export async function GET() {
  try {
    const [rows] = await db.execute<EmployeeRow[]>(
      `SELECT
        id,
        employee_code,
        full_name,
        phone,
        email,
        department,
        designation,
        joining_date,
        address,
        status,
        notes,
        monthly_salary,
        daily_salary,
        overtime_hourly_rate,
        created_at
      FROM employees
      ORDER BY id DESC`
    );

    return NextResponse.json({
      success: true,
      employees: rows,
    });
  } catch (error) {
    console.error("Fetch employees error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to fetch employees.",
      },
      { status: 500 }
    );
  }
}

// POST: Add a new employee
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const {
      fullName,
      phone,
      email,
      department,
      designation,
      joiningDate,
      address,
      status,
      notes,
      monthlySalary,
    } = body;

    if (
      typeof fullName !== "string" ||
      !fullName.trim() ||
      typeof phone !== "string" ||
      !phone.trim() ||
      typeof department !== "string" ||
      !department.trim() ||
      typeof designation !== "string" ||
      !designation.trim()
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Please fill in all required fields.",
        },
        { status: 400 }
      );
    }

    // Only monthly salary comes from the user
    const monthly = Number(monthlySalary ?? 0);

    if (!Number.isFinite(monthly) || monthly < 0) {
      return NextResponse.json(
        {
          success: false,
          message: "Monthly salary must be a valid non-negative amount.",
        },
        { status: 400 }
      );
    }

    // Automatically calculate daily salary and overtime rate
    const daysInMonth = getDaysInCurrentMonth();
    const daily = Number((monthly / daysInMonth).toFixed(2));
    const overtimeRate = Number((daily / 9).toFixed(2));

    // Generate employee code
    const [lastRows] = await db.execute<RowDataPacket[]>(
      "SELECT id FROM employees ORDER BY id DESC LIMIT 1"
    );

    const nextId = Number(lastRows[0]?.id || 0) + 1;
    const employeeCode = `EMP-${String(nextId).padStart(4, "0")}`;

    // Insert employee
    await db.execute(
      `INSERT INTO employees (
        employee_code,
        full_name,
        phone,
        email,
        department,
        designation,
        joining_date,
        address,
        status,
        notes,
        monthly_salary,
        daily_salary,
        overtime_hourly_rate
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        employeeCode,
        fullName.trim(),
        phone.trim(),
        email?.trim() || null,
        department.trim(),
        designation.trim(),
        joiningDate || null,
        address?.trim() || null,
        status === "INACTIVE" ? "INACTIVE" : "ACTIVE",
        notes?.trim() || null,
        monthly,
        daily,
        overtimeRate,
      ]
    );

    return NextResponse.json({
      success: true,
      message: "Employee added successfully.",
      employeeCode,
      salaryCalculation: {
        monthlySalary: monthly,
        dailySalary: daily,
        overtimeHourlyRate: overtimeRate,
        daysInMonth,
      },
    });
  } catch (error) {
    console.error("Create employee error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to add employee.",
      },
      { status: 500 }
    );
  }
}