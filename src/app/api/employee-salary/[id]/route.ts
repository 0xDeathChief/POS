
import { NextResponse } from "next/server";
import type { RowDataPacket, ResultSetHeader } from "mysql2";
import { db } from "@/lib/db";
import {
  calculateEmployeeSalaryRates,
  getCurrentDhakaMonth,
} from "@/lib/employee-salary-rates";

type Props = {
  params: Promise<{ id: string }>;
};

type EmployeeRow = RowDataPacket & {
  id: number;
  employee_code: string;
  full_name: string;
  department: string;
  designation: string;
  monthly_salary: number | string;
  daily_salary: number | string;
  overtime_hourly_rate: number | string;
};

type TransactionRow = RowDataPacket & {
  id: number;
  transaction_type: "SALARY" | "ADVANCE";
  amount: number | string;
  payment_date: string;
  payment_method: string;
  salary_month: string | null;
  notes: string | null;
  created_at: string;
};

type AttendanceSummaryRow = RowDataPacket & {
  eligible_days: number | string;
  absent_days: number | string;
  overtime_hours: number | string;
};

type MonthlyTransactionRow = RowDataPacket & {
  salary_paid: number | string;
  advance_paid: number | string;
};

type MonthlyBonusRow = RowDataPacket & {
  total_bonus: number | string;
};

function isValidMonth(value: string | null): boolean {
  return !!value && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

function isValidDate(value: string | null): boolean {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function getToday() {
  return new Date().toLocaleDateString("en-CA", {
    timeZone: "Asia/Dhaka",
  });
}

function getMonthDates(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);

  const startDate = `${month}-01`;

  const endDate = new Date(
    Date.UTC(year, monthNumber, 1),
  )
    .toISOString()
    .slice(0, 10);

  const daysInMonth = new Date(
    Date.UTC(year, monthNumber, 0),
  ).getUTCDate();

  return { startDate, endDate, daysInMonth };
}

function getAttendanceEndDate(monthEnd: string) {
  const tomorrow = new Date(`${getToday()}T00:00:00.000Z`);

  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);

  const tomorrowString = tomorrow.toISOString().slice(0, 10);

  return monthEnd < tomorrowString ? monthEnd : tomorrowString;
}

function roundMoney(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

// GET: Employee salary statement
export async function GET(request: Request, { params }: Props) {
  try {
    const { id } = await params;
    const employeeId = Number(id);

    if (!Number.isInteger(employeeId) || employeeId <= 0) {
      return NextResponse.json(
        { message: "Invalid employee ID." },
        { status: 400 },
      );
    }

    const { searchParams } = new URL(request.url);

    const month = searchParams.get("month");
    const from = searchParams.get("from");
    const to = searchParams.get("to");

    if (month && !isValidMonth(month)) {
      return NextResponse.json(
        { message: "Invalid month. Use YYYY-MM format." },
        { status: 400 },
      );
    }

    if ((from && !isValidDate(from)) || (to && !isValidDate(to))) {
      return NextResponse.json(
        { message: "Invalid date filter. Use YYYY-MM-DD format." },
        { status: 400 },
      );
    }

    if (from && to && from > to) {
      return NextResponse.json(
        { message: "Start date cannot be after end date." },
        { status: 400 },
      );
    }

    // Find employee
    const [employees] = await db.execute<EmployeeRow[]>(
      `SELECT
        id,
        employee_code,
        full_name,
        department,
        designation,
        monthly_salary,
        daily_salary,
        overtime_hourly_rate
       FROM employees
       WHERE id = ?`,
      [employeeId],
    );

    if (employees.length === 0) {
      return NextResponse.json(
        { message: "Employee not found." },
        { status: 404 },
      );
    }

    const employee = employees[0];

    // Calculate rates for the selected month,
    // or current Bangladesh month when no month is selected.
    const rateMonth = month || getCurrentDhakaMonth();

    const currentRates = calculateEmployeeSalaryRates(
      Number(employee.monthly_salary || 0),
      rateMonth,
    );

    // Return dynamically calculated rates instead of old database values.
    const employeeWithRates = {
      ...employee,
      daily_salary: currentRates.dailySalary,
      overtime_hourly_rate: currentRates.overtimeHourlyRate,
    };

    // Build transaction history query
    let sql = `
      SELECT
        id,
        transaction_type,
        amount,
        payment_date,
        payment_method,
        salary_month,
        notes,
        created_at
      FROM employee_salary_transactions
      WHERE employee_id = ?
    `;

    const values: (string | number)[] = [employeeId];

    if (month) {
      sql += ` AND salary_month = ?`;
      values.push(month);
    }

    if (from) {
      sql += ` AND payment_date >= ?`;
      values.push(from);
    }

    if (to) {
      sql += ` AND payment_date <= ?`;
      values.push(to);
    }

    sql += ` ORDER BY payment_date DESC, id DESC`;

    const [transactions] = await db.execute<TransactionRow[]>(
      sql,
      values,
    );

    const salaryPaid = roundMoney(
      transactions
        .filter((item) => item.transaction_type === "SALARY")
        .reduce((sum, item) => sum + Number(item.amount), 0),
    );

    const advancePaid = roundMoney(
      transactions
        .filter((item) => item.transaction_type === "ADVANCE")
        .reduce((sum, item) => sum + Number(item.amount), 0),
    );

    // Monthly salary breakdown
    let salaryBreakdown = null;

    if (month) {
      const { startDate, endDate, daysInMonth } =
        getMonthDates(month);

      const attendanceEndDate = getAttendanceEndDate(endDate);

      // Attendance and overtime summary
      const [attendanceRows] =
        await db.execute<AttendanceSummaryRow[]>(
          `SELECT
            COALESCE(
              SUM(
                CASE
                  WHEN status IN ('PRESENT', 'LATE') THEN 1
                  ELSE 0
                END
              ),
              0
            ) AS eligible_days,

            COALESCE(
              SUM(
                CASE
                  WHEN status = 'ABSENT' THEN 1
                  ELSE 0
                END
              ),
              0
            ) AS absent_days,

            COALESCE(
              SUM(
                CASE
                  WHEN overtime_start IS NOT NULL
                    AND overtime_end IS NOT NULL
                    AND overtime_end > overtime_start
                  THEN
                    (TIME_TO_SEC(overtime_end) - TIME_TO_SEC(overtime_start)) / 3600
                  ELSE 0
                END
              ),
              0
            ) AS overtime_hours

          FROM employee_attendance

          WHERE employee_id = ?
            AND attendance_date >= ?
            AND attendance_date < ?`,
          [employeeId, startDate, attendanceEndDate],
        );

      const attendance = attendanceRows[0];

      const eligibleDays = Number(attendance?.eligible_days || 0);
      const absentDays = Number(attendance?.absent_days || 0);
      const overtimeHours = Number(attendance?.overtime_hours || 0);

      const monthlySalary = Number(employee.monthly_salary || 0);

      // Calculate daily and overtime rates for this selected month.
      const rates = calculateEmployeeSalaryRates(
        monthlySalary,
        month,
      );

      const calculatedDailyRate = rates.dailySalary;
      const overtimeHourlyRate = rates.overtimeHourlyRate;

      // Calendar-day salary calculation
      let absentDeduction = 0;
      let baseEarnedSalary = 0;

      if (monthlySalary > 0) {
        absentDeduction = roundMoney(
          calculatedDailyRate * absentDays,
        );

        baseEarnedSalary = roundMoney(
          Math.max(0, monthlySalary - absentDeduction),
        );
      } else {
        const savedDailySalary = Number(employee.daily_salary || 0);

        baseEarnedSalary = roundMoney(
          savedDailySalary * eligibleDays,
        );
      }

      // Overtime calculation
      const overtimePay = roundMoney(
        overtimeHours * overtimeHourlyRate,
      );

      // Monthly employee bonus calculation
      const [bonusRows] = await db.execute<MonthlyBonusRow[]>(
        `SELECT
          COALESCE(SUM(bonus_amount), 0) AS total_bonus
         FROM employee_salary_bonuses
         WHERE employee_id = ?
           AND bonus_month = ?`,
        [employeeId, month],
      );

      const bonusAmount = roundMoney(
        Number(bonusRows[0]?.total_bonus || 0),
      );

      // Total earned salary includes base salary, overtime and bonus
      const totalEarnedSalary = roundMoney(
        baseEarnedSalary + overtimePay + bonusAmount,
      );

      // Fetch all payments and advances for this salary month
      const [monthlyTransactions] =
        await db.execute<MonthlyTransactionRow[]>(
          `SELECT
            COALESCE(
              SUM(
                CASE
                  WHEN transaction_type = 'SALARY'
                  THEN amount
                  ELSE 0
                END
              ),
              0
            ) AS salary_paid,

            COALESCE(
              SUM(
                CASE
                  WHEN transaction_type = 'ADVANCE'
                  THEN amount
                  ELSE 0
                END
              ),
              0
            ) AS advance_paid

          FROM employee_salary_transactions

          WHERE employee_id = ?
            AND salary_month = ?`,
          [employeeId, month],
        );

      const monthlySalaryPaid = Number(
        monthlyTransactions[0]?.salary_paid || 0,
      );

      const monthlyAdvancePaid = Number(
        monthlyTransactions[0]?.advance_paid || 0,
      );

      // Remaining salary includes bonus
      const remainingSalary = roundMoney(
        totalEarnedSalary -
          monthlySalaryPaid -
          monthlyAdvancePaid,
      );

      salaryBreakdown = {
        month,

        days_in_month: daysInMonth,
        attendance_calculated_through: getToday(),

        monthly_salary: monthlySalary,
        daily_salary: calculatedDailyRate,

        eligible_days: eligibleDays,
        absent_days: absentDays,

        calculated_daily_rate: calculatedDailyRate,
        absent_deduction: absentDeduction,

        base_earned_salary: baseEarnedSalary,

        overtime_hours: roundMoney(overtimeHours),
        overtime_hourly_rate: overtimeHourlyRate,
        overtime_pay: overtimePay,

        bonus_amount: bonusAmount,

        earned_salary: totalEarnedSalary,

        salary_paid: roundMoney(monthlySalaryPaid),
        advance_paid: roundMoney(monthlyAdvancePaid),

        remaining_salary: remainingSalary,
      };
    }

    return NextResponse.json({
      success: true,

      employee: employeeWithRates,

      salaryBreakdown,

      summary: {
        salary_paid: salaryPaid,
        advance_paid: advancePaid,
        total_transactions: transactions.length,
      },

      transactions: transactions.map((item) => ({
        ...item,
        amount: Number(item.amount),
      })),
    });
  } catch (error) {
    console.error("Employee salary statement error:", error);

    return NextResponse.json(
      { message: "Failed to fetch employee salary statement." },
      { status: 500 },
    );
  }
}

// DELETE: Delete one transaction OR remove employee from a month's report
export async function DELETE(request: Request, { params }: Props) {
  try {
    const { id } = await params;
    const employeeId = Number(id);

    if (!Number.isInteger(employeeId) || employeeId <= 0) {
      return NextResponse.json(
        { message: "Invalid employee ID." },
        { status: 400 },
      );
    }

    const { searchParams } = new URL(request.url);

    const transactionIdParam = searchParams.get("transactionId");
    const month = searchParams.get("month");

    // OPTION 1: Delete one salary or advance transaction
    if (transactionIdParam !== null) {
      const transactionId = Number(transactionIdParam);

      if (!Number.isInteger(transactionId) || transactionId <= 0) {
        return NextResponse.json(
          { message: "Invalid transaction ID." },
          { status: 400 },
        );
      }

      const [result] = await db.execute<ResultSetHeader>(
        `DELETE FROM employee_salary_transactions
         WHERE id = ?
         AND employee_id = ?`,
        [transactionId, employeeId],
      );

      if (result.affectedRows === 0) {
        return NextResponse.json(
          { message: "Transaction not found." },
          { status: 404 },
        );
      }

      return NextResponse.json({
        success: true,
        deletedCount: result.affectedRows,
        message: "Transaction deleted successfully.",
      });
    }

    // OPTION 2: Remove employee from selected month's salary report
    if (!isValidMonth(month)) {
      return NextResponse.json(
        { message: "Invalid salary month. Use YYYY-MM format." },
        { status: 400 },
      );
    }

    const connection = await db.getConnection();

    try {
      await connection.beginTransaction();

      // Confirm employee exists
      const [employees] = await connection.execute<EmployeeRow[]>(
        `SELECT id
         FROM employees
         WHERE id = ?
         FOR UPDATE`,
        [employeeId],
      );

      if (employees.length === 0) {
        await connection.rollback();

        return NextResponse.json(
          { message: "Employee not found." },
          { status: 404 },
        );
      }

      // Delete salary and advance transactions for this month
      const [result] = await connection.execute<ResultSetHeader>(
        `DELETE FROM employee_salary_transactions
         WHERE employee_id = ?
         AND salary_month = ?`,
        [employeeId, month],
      );

      // Hide employee from this month's report
      await connection.execute(
        `INSERT INTO employee_salary_report_hidden
          (employee_id, salary_month)
         VALUES (?, ?)
         ON DUPLICATE KEY UPDATE
          hidden_at = CURRENT_TIMESTAMP`,
        [employeeId, month],
      );

      await connection.commit();

      return NextResponse.json({
        success: true,
        deletedCount: result.affectedRows,
        message:
          "Employee removed from this month's salary report. Employee profile and attendance remain unchanged.",
      });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  } catch (error) {
    console.error("Delete employee salary error:", error);

    return NextResponse.json(
      { message: "Failed to delete salary transaction or report." },
      { status: 500 },
    );
  }
}