
import { NextResponse } from "next/server";
import { RowDataPacket, ResultSetHeader } from "mysql2";
import { db } from "@/lib/db";
import {
  calculateEmployeeSalaryRates,
  getCurrentDhakaMonth,
} from "@/lib/employee-salary-rates";

type EmployeeDetails = RowDataPacket & {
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
  monthly_salary: number | string;
  daily_salary: number | string;
  overtime_hourly_rate: number | string;
  created_at: string;
};

type AttendanceSummary = RowDataPacket & {
  total_days: number;
  present_days: number;
  absent_days: number;
  late_days: number;
  leave_days: number;
};

type OvertimeSummary = RowDataPacket & {
  total_overtime_seconds: number;
  overtime_days: number;
};

type Bonus = RowDataPacket & {
  id: number;
  bonus_month: string;
  bonus_amount: number;
  notes: string | null;
  created_at: string;
};

type RouteContext = {
  params: Promise<{ id: string }>;
};

async function getEmployeeId(params: RouteContext["params"]) {
  const { id } = await params;
  const employeeId = Number(id);

  if (!Number.isInteger(employeeId) || employeeId <= 0) {
    return null;
  }

  return employeeId;
}

// GET: Employee details, attendance, overtime and bonuses
export async function GET(request: Request, { params }: RouteContext) {
  try {
    const employeeId = await getEmployeeId(params);

    if (!employeeId) {
      return NextResponse.json(
        { success: false, message: "Invalid employee ID." },
        { status: 400 }
      );
    }

    const [employeeRows] = await db.execute<EmployeeDetails[]>(
      `SELECT
        id, employee_code, full_name, phone, email,
        department, designation, joining_date, address,
        status, notes, monthly_salary, daily_salary,
        overtime_hourly_rate, created_at
      FROM employees
      WHERE id = ?
      LIMIT 1`,
      [employeeId]
    );

    if (employeeRows.length === 0) {
      return NextResponse.json(
        { success: false, message: "Employee not found." },
        { status: 404 }
      );
    }

    const [summaryRows] = await db.execute<AttendanceSummary[]>(
      `SELECT
        COUNT(*) AS total_days,
        COALESCE(SUM(status = 'PRESENT'), 0) AS present_days,
        COALESCE(SUM(status = 'ABSENT'), 0) AS absent_days,
        COALESCE(SUM(status = 'LATE'), 0) AS late_days,
        COALESCE(SUM(status = 'LEAVE'), 0) AS leave_days
      FROM employee_attendance
      WHERE employee_id = ?`,
      [employeeId]
    );

    const [overtimeRows] = await db.execute<OvertimeSummary[]>(
      `SELECT
        COALESCE(
          SUM(
            CASE
              WHEN overtime_start IS NOT NULL
                AND overtime_end IS NOT NULL
                AND overtime_end > overtime_start
              THEN TIME_TO_SEC(
                TIMEDIFF(overtime_end, overtime_start)
              )
              ELSE 0
            END
          ), 0
        ) AS total_overtime_seconds,

        COALESCE(
          SUM(
            CASE
              WHEN overtime_start IS NOT NULL
                AND overtime_end IS NOT NULL
                AND overtime_end > overtime_start
              THEN 1
              ELSE 0
            END
          ), 0
        ) AS overtime_days

      FROM employee_attendance
      WHERE employee_id = ?`,
      [employeeId]
    );

    const [bonusRows] = await db.execute<Bonus[]>(
      `SELECT
        id,
        bonus_month,
        bonus_amount,
        notes,
        created_at
      FROM employee_salary_bonuses
      WHERE employee_id = ?
      ORDER BY bonus_month DESC, id DESC`,
      [employeeId]
    );

    const employee = employeeRows[0];
    const overtime = overtimeRows[0];

    // Use the current Bangladesh month for Employee Details.
    const currentMonth = getCurrentDhakaMonth();

    // Calculate daily salary and OT rate automatically.
    const rates = calculateEmployeeSalaryRates(
      Number(employee.monthly_salary || 0),
      currentMonth
    );

    // Return calculated rates instead of saved database rates.
    const employeeWithRates = {
      ...employee,
      daily_salary: rates.dailySalary,
      overtime_hourly_rate: rates.overtimeHourlyRate,
    };

    const totalOvertimeHours =
      Number(overtime.total_overtime_seconds || 0) / 3600;

    const overtimeHourlyRate = rates.overtimeHourlyRate;

    const totalOvertimeEarnings =
      totalOvertimeHours * overtimeHourlyRate;

    const totalBonus = bonusRows.reduce(
      (sum, bonus) => sum + Number(bonus.bonus_amount || 0),
      0
    );

    return NextResponse.json({
      success: true,

      employee: employeeWithRates,

      attendanceSummary: summaryRows[0],

      overtimeSummary: {
        total_overtime_hours: Number(totalOvertimeHours.toFixed(2)),
        overtime_days: Number(overtime.overtime_days || 0),
        overtime_hourly_rate: overtimeHourlyRate,
        total_overtime_earnings: Number(
          totalOvertimeEarnings.toFixed(2)
        ),
      },

      bonuses: bonusRows,

      total_bonus: Number(totalBonus.toFixed(2)),
    });
  } catch (error) {
    console.error("Employee details API GET error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to load employee details." },
      { status: 500 }
    );
  }
}

// POST: Add employee bonus
export async function POST(request: Request, { params }: RouteContext) {
  try {
    const employeeId = await getEmployeeId(params);

    if (!employeeId) {
      return NextResponse.json(
        { success: false, message: "Invalid employee ID." },
        { status: 400 }
      );
    }

    const body = await request.json();

    const bonusMonth = String(body.bonusMonth || "").trim();
    const bonusAmount = Number(body.bonusAmount);
    const notes = String(body.notes || "").trim() || null;

    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(bonusMonth)) {
      return NextResponse.json(
        { success: false, message: "Select a valid bonus month." },
        { status: 400 }
      );
    }

    if (!Number.isFinite(bonusAmount) || bonusAmount <= 0) {
      return NextResponse.json(
        { success: false, message: "Bonus amount must be greater than zero." },
        { status: 400 }
      );
    }

    if (notes && notes.length > 500) {
      return NextResponse.json(
        { success: false, message: "Bonus note cannot exceed 500 characters." },
        { status: 400 }
      );
    }

    const [employeeRows] = await db.execute<RowDataPacket[]>(
      "SELECT id FROM employees WHERE id = ? LIMIT 1",
      [employeeId]
    );

    if (employeeRows.length === 0) {
      return NextResponse.json(
        { success: false, message: "Employee not found." },
        { status: 404 }
      );
    }

    const [result] = await db.execute<ResultSetHeader>(
      `INSERT INTO employee_salary_bonuses
        (employee_id, bonus_month, bonus_amount, notes)
       VALUES (?, ?, ?, ?)`,
      [employeeId, bonusMonth, bonusAmount, notes]
    );

    return NextResponse.json(
      {
        success: true,
        message: "Employee bonus added successfully.",
        bonusId: result.insertId,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Employee details API POST error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to add employee bonus." },
      { status: 500 }
    );
  }
}

// DELETE: Remove employee bonus
export async function DELETE(
  request: Request,
  { params }: RouteContext
) {
  try {
    const employeeId = await getEmployeeId(params);

    const { searchParams } = new URL(request.url);
    const bonusId = Number(searchParams.get("bonusId"));

    if (
      !employeeId ||
      !Number.isInteger(bonusId) ||
      bonusId <= 0
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid employee or bonus ID." },
        { status: 400 }
      );
    }

    const [result] = await db.execute<ResultSetHeader>(
      `DELETE FROM employee_salary_bonuses
       WHERE id = ? AND employee_id = ?`,
      [bonusId, employeeId]
    );

    if (result.affectedRows === 0) {
      return NextResponse.json(
        { success: false, message: "Bonus record not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Bonus deleted successfully.",
    });
  } catch (error) {
    console.error("Delete employee bonus error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to delete bonus." },
      { status: 500 }
    );
  }
}