
import { NextRequest, NextResponse } from "next/server";
import type { RowDataPacket, ResultSetHeader } from "mysql2";
import { db } from "@/lib/db";

type EmployeeRow = RowDataPacket & {
  id: number;
};

type RouteContext = {
  params: Promise<{ id: string }>;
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

// PUT: Update employee
export async function PUT(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const employeeId = Number(id);

    if (!Number.isInteger(employeeId) || employeeId <= 0) {
      return NextResponse.json(
        { success: false, message: "Invalid employee ID." },
        { status: 400 }
      );
    }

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
          message: "Name, phone, department and designation are required.",
        },
        { status: 400 }
      );
    }

    // Only monthly salary comes from the user
    const monthly = Number(monthlySalary ?? 0);

    if (!Number.isFinite(monthly) || monthly < 0) {
      return NextResponse.json(
        { success: false, message: "Invalid monthly salary amount." },
        { status: 400 }
      );
    }

    // Automatically calculate daily salary and overtime rate
    const daysInMonth = getDaysInCurrentMonth();
    const daily = Number((monthly / daysInMonth).toFixed(2));
    const overtimeRate = Number((daily / 9).toFixed(2));

    // Check employee
    const [rows] = await db.execute<EmployeeRow[]>(
      "SELECT id FROM employees WHERE id = ?",
      [employeeId]
    );

    if (rows.length === 0) {
      return NextResponse.json(
        { success: false, message: "Employee not found." },
        { status: 404 }
      );
    }

    // Update employee
    await db.execute(
      `UPDATE employees
       SET full_name = ?,
           phone = ?,
           email = ?,
           department = ?,
           designation = ?,
           joining_date = ?,
           address = ?,
           status = ?,
           notes = ?,
           monthly_salary = ?,
           daily_salary = ?,
           overtime_hourly_rate = ?
       WHERE id = ?`,
      [
        fullName.trim(),
        phone.trim(),
        typeof email === "string" && email.trim() ? email.trim() : null,
        department.trim(),
        designation.trim(),
        joiningDate || null,
        typeof address === "string" && address.trim() ? address.trim() : null,
        status === "INACTIVE" ? "INACTIVE" : "ACTIVE",
        typeof notes === "string" && notes.trim() ? notes.trim() : null,
        monthly,
        daily,
        overtimeRate,
        employeeId,
      ]
    );

    return NextResponse.json({
      success: true,
      message: "Employee updated successfully.",
      salaryCalculation: {
        monthlySalary: monthly,
        dailySalary: daily,
        overtimeHourlyRate: overtimeRate,
        daysInMonth,
      },
    });
  } catch (error) {
    console.error("Update employee error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to update employee." },
      { status: 500 }
    );
  }
}

// DELETE: Delete employee
export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const employeeId = Number(id);

    if (!Number.isInteger(employeeId) || employeeId <= 0) {
      return NextResponse.json(
        { success: false, message: "Invalid employee ID." },
        { status: 400 }
      );
    }

    const [result] = await db.execute<ResultSetHeader>(
      "DELETE FROM employees WHERE id = ?",
      [employeeId]
    );

    if (result.affectedRows === 0) {
      return NextResponse.json(
        { success: false, message: "Employee not found." },
        { status: 404 }
      );
    }

    const [remainingEmployees] = await db.execute<EmployeeRow[]>(
      "SELECT id FROM employees LIMIT 1"
    );

    if (remainingEmployees.length === 0) {
      await db.execute("ALTER TABLE employees AUTO_INCREMENT = 1");
    }

    return NextResponse.json({
      success: true,
      message: "Employee permanently deleted successfully.",
    });
  } catch (error) {
    console.error("Delete employee error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to delete employee." },
      { status: 500 }
    );
  }
}