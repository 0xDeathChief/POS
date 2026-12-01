import { NextResponse } from "next/server";
import type { RowDataPacket, ResultSetHeader } from "mysql2";
import { db } from "@/lib/db";
import { calculateEmployeeSalaryRates } from "@/lib/employee-salary-rates";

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

type SummaryRow = RowDataPacket & {
  employee_id: number;
  eligible_days: number;
  absent_days: number;
  overtime_hours: number | string;
  salary_paid: number | string;
  advance_paid: number | string;
  bonus_amount: number | string;
};

type HiddenRow = RowDataPacket & {
  employee_id: number;
};

function getToday() {
  return new Date().toLocaleDateString("en-CA", {
    timeZone: "Asia/Dhaka",
  });
}

function getCurrentMonth() {
  return getToday().slice(0, 7);
}

function isValidMonth(month: string) {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(month);
}

function isValidDate(date: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;

  const parsed = new Date(`${date}T00:00:00.000Z`);

  return (
    Number.isFinite(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === date
  );
}

function getMonthDates(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);

  const startDate = `${month}-01`;

  const endDate = new Date(Date.UTC(year, monthNumber, 1))
    .toISOString()
    .slice(0, 10);

  const daysInMonth = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();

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

function calculateEarnedSalary({
  monthlySalary,
  dailySalary,
  eligibleDays,
  absentDays,
  daysInMonth,
}: {
  monthlySalary: number;
  dailySalary: number;
  eligibleDays: number;
  absentDays: number;
  daysInMonth: number;
}) {
  if (monthlySalary > 0) {
    const calculatedDailyRate = monthlySalary / daysInMonth;
    const absentDeduction = calculatedDailyRate * absentDays;

    return {
      dailyRate: roundMoney(calculatedDailyRate),
      absentDeduction: roundMoney(absentDeduction),
      earnedSalary: roundMoney(Math.max(0, monthlySalary - absentDeduction)),
    };
  }

  return {
    dailyRate: roundMoney(dailySalary),
    absentDeduction: 0,
    earnedSalary: roundMoney(dailySalary * eligibleDays),
  };
}

// GET: Employee salary report
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);

    const month = searchParams.get("month") || getCurrentMonth();

    if (!isValidMonth(month)) {
      return NextResponse.json(
        { message: "Invalid salary month. Use YYYY-MM format." },
        { status: 400 },
      );
    }

    const { startDate, endDate, daysInMonth } = getMonthDates(month);
    const attendanceEndDate = getAttendanceEndDate(endDate);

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
      WHERE status = 'ACTIVE'
      ORDER BY full_name ASC`,
    );

    const [summaries] = await db.execute<SummaryRow[]>(
      `SELECT
        e.id AS employee_id,
        COALESCE(a.eligible_days, 0) AS eligible_days,
        COALESCE(a.absent_days, 0) AS absent_days,
        COALESCE(a.overtime_hours, 0) AS overtime_hours,
        COALESCE(b.bonus_amount, 0) AS bonus_amount,
        COALESCE(t.salary_paid, 0) AS salary_paid,
        COALESCE(t.advance_paid, 0) AS advance_paid
      FROM employees e

      LEFT JOIN (
        SELECT
          employee_id,
          SUM(
            CASE WHEN status IN ('PRESENT', 'LATE') THEN 1 ELSE 0 END
          ) AS eligible_days,
          SUM(
            CASE WHEN status = 'ABSENT' THEN 1 ELSE 0 END
          ) AS absent_days,
          SUM(
            CASE
              WHEN overtime_start IS NOT NULL
                AND overtime_end IS NOT NULL
                AND overtime_end > overtime_start
              THEN
                (TIME_TO_SEC(overtime_end) - TIME_TO_SEC(overtime_start)) / 3600
              ELSE 0
            END
          ) AS overtime_hours
        FROM employee_attendance
        WHERE attendance_date >= ?
          AND attendance_date < ?
        GROUP BY employee_id
      ) a ON a.employee_id = e.id

      LEFT JOIN (
        SELECT
          employee_id,
          COALESCE(SUM(bonus_amount), 0) AS bonus_amount
        FROM employee_salary_bonuses
        WHERE bonus_month = ?
        GROUP BY employee_id
      ) b ON b.employee_id = e.id

      LEFT JOIN (
        SELECT
          employee_id,
          SUM(
            CASE WHEN transaction_type = 'SALARY' THEN amount ELSE 0 END
          ) AS salary_paid,
          SUM(
            CASE WHEN transaction_type = 'ADVANCE' THEN amount ELSE 0 END
          ) AS advance_paid
        FROM employee_salary_transactions
        WHERE salary_month = ?
        GROUP BY employee_id
      ) t ON t.employee_id = e.id

      WHERE e.status = 'ACTIVE'`,
      [startDate, attendanceEndDate, month, month],
    );

    const [hiddenRows] = await db.execute<HiddenRow[]>(
      `SELECT employee_id
       FROM employee_salary_report_hidden
       WHERE salary_month = ?`,
      [month],
    );

    const hiddenIds = new Set(hiddenRows.map((row) => Number(row.employee_id)));

    const summaryMap = new Map(
      summaries.map((item) => [Number(item.employee_id), item]),
    );

    const result = employees.map((employee) => {
      const summary = summaryMap.get(employee.id);

      const monthlySalary = Number(employee.monthly_salary || 0);

      // Shared daily salary and OT calculation
      const rates = calculateEmployeeSalaryRates(monthlySalary, month);

      const dailySalary = rates.dailySalary;
      const overtimeHourlyRate = rates.overtimeHourlyRate;

      const eligibleDays = Number(summary?.eligible_days || 0);
      const absentDays = Number(summary?.absent_days || 0);
      const overtimeHours = Number(summary?.overtime_hours || 0);

      const salaryPaid = Number(summary?.salary_paid || 0);
      const advancePaid = Number(summary?.advance_paid || 0);
      const bonusAmount = Number(summary?.bonus_amount || 0);

      const calculation = calculateEarnedSalary({
        monthlySalary,
        dailySalary,
        eligibleDays,
        absentDays,
        daysInMonth,
      });

      const overtimePay = roundMoney(overtimeHours * overtimeHourlyRate);

      const totalEarnedSalary = roundMoney(
        calculation.earnedSalary + overtimePay + bonusAmount,
      );

      const remainingSalary = roundMoney(
        totalEarnedSalary - advancePaid - salaryPaid,
      );

      return {
        id: employee.id,
        employee_code: employee.employee_code,
        full_name: employee.full_name,
        department: employee.department,
        designation: employee.designation,

        monthly_salary: monthlySalary,
        daily_salary: dailySalary,

        days_in_month: daysInMonth,
        eligible_days: eligibleDays,
        absent_days: absentDays,

        calculated_daily_rate: calculation.dailyRate,
        absent_deduction: calculation.absentDeduction,

        base_earned_salary: calculation.earnedSalary,

        overtime_hourly_rate: overtimeHourlyRate,
        overtime_hours: roundMoney(overtimeHours),
        overtime_pay: overtimePay,

        bonus_amount: bonusAmount,

        earned_salary: totalEarnedSalary,
        salary_paid: salaryPaid,
        advance_paid: advancePaid,
        remaining_salary: remainingSalary,
      };
    });

    const reportEmployees = result.filter(
      (employee) => !hiddenIds.has(employee.id),
    );

    return NextResponse.json({
      success: true,
      month,
      daysInMonth,
      attendanceCalculatedThrough: getToday(),

      employees: result,
      reportEmployees,

      totals: {
        base_earned_salary: roundMoney(
          reportEmployees.reduce(
            (sum, item) => sum + item.base_earned_salary,
            0,
          ),
        ),

        overtime_pay: roundMoney(
          reportEmployees.reduce((sum, item) => sum + item.overtime_pay, 0),
        ),

        bonus_amount: roundMoney(
          reportEmployees.reduce((sum, item) => sum + item.bonus_amount, 0),
        ),

        earned_salary: roundMoney(
          reportEmployees.reduce((sum, item) => sum + item.earned_salary, 0),
        ),

        salary_paid: roundMoney(
          reportEmployees.reduce((sum, item) => sum + item.salary_paid, 0),
        ),

        advance_paid: roundMoney(
          reportEmployees.reduce((sum, item) => sum + item.advance_paid, 0),
        ),

        remaining_salary: roundMoney(
          reportEmployees.reduce((sum, item) => sum + item.remaining_salary, 0),
        ),
      },
    });
  } catch (error) {
    console.error("Employee salary GET error:", error);

    return NextResponse.json(
      { message: "Failed to fetch employee salary information." },
      { status: 500 },
    );
  }
}

// POST: Record salary or advance payment
export async function POST(request: Request) {
  const connection = await db.getConnection();

  let transactionStarted = false;

  try {
    const body = await request.json();

    const employeeId = Number(body.employeeId);
    const amount = Number(body.amount);

    const transactionType = body.transactionType;
    const paymentDate = body.paymentDate;
    const paymentMethod = body.paymentMethod || "CASH";
    const salaryMonth = body.salaryMonth;
    const notes = body.notes || null;

    if (
      !Number.isInteger(employeeId) ||
      employeeId <= 0 ||
      !Number.isFinite(amount) ||
      amount <= 0
    ) {
      return NextResponse.json(
        { message: "Please provide a valid employee and amount." },
        { status: 400 },
      );
    }

    if (!["SALARY", "ADVANCE"].includes(transactionType)) {
      return NextResponse.json(
        { message: "Invalid transaction type." },
        { status: 400 },
      );
    }

    if (!["CASH", "BANK", "MOBILE_BANKING"].includes(paymentMethod)) {
      return NextResponse.json(
        { message: "Invalid payment method." },
        { status: 400 },
      );
    }

    if (typeof salaryMonth !== "string" || !isValidMonth(salaryMonth)) {
      return NextResponse.json(
        { message: "Please provide a valid salary month." },
        { status: 400 },
      );
    }

    if (typeof paymentDate !== "string" || !isValidDate(paymentDate)) {
      return NextResponse.json(
        { message: "Please provide a valid payment date." },
        { status: 400 },
      );
    }

    if (notes !== null && typeof notes !== "string") {
      return NextResponse.json({ message: "Invalid notes." }, { status: 400 });
    }

    await connection.beginTransaction();
    transactionStarted = true;

    const [employees] = await connection.execute<EmployeeRow[]>(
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
      WHERE id = ?
        AND status = 'ACTIVE'
      FOR UPDATE`,
      [employeeId],
    );

    if (employees.length === 0) {
      await connection.rollback();
      transactionStarted = false;

      return NextResponse.json(
        { message: "Active employee not found." },
        { status: 404 },
      );
    }

    const employee = employees[0];

    const monthlySalary = Number(employee.monthly_salary || 0);

    const rates = calculateEmployeeSalaryRates(monthlySalary, salaryMonth);

    const dailySalary = rates.dailySalary;
    const overtimeHourlyRate = rates.overtimeHourlyRate;

    const { startDate, endDate, daysInMonth } = getMonthDates(salaryMonth);

    const attendanceEndDate = getAttendanceEndDate(endDate);

    const [attendanceRows] = await connection.execute<RowDataPacket[]>(
      `SELECT
        SUM(
          CASE
            WHEN status IN ('PRESENT', 'LATE') THEN 1
            ELSE 0
          END
        ) AS eligible_days,

        SUM(
          CASE
            WHEN status = 'ABSENT' THEN 1
            ELSE 0
          END
        ) AS absent_days,

        SUM(
          CASE
            WHEN overtime_start IS NOT NULL
              AND overtime_end IS NOT NULL
              AND overtime_end > overtime_start
            THEN
              (TIME_TO_SEC(overtime_end) - TIME_TO_SEC(overtime_start)) / 3600
            ELSE 0
          END
        ) AS overtime_hours

      FROM employee_attendance

      WHERE employee_id = ?
        AND attendance_date >= ?
        AND attendance_date < ?`,
      [employeeId, startDate, attendanceEndDate],
    );

    const eligibleDays = Number(attendanceRows[0]?.eligible_days || 0);

    const absentDays = Number(attendanceRows[0]?.absent_days || 0);

    const overtimeHours = Number(attendanceRows[0]?.overtime_hours || 0);

    const calculation = calculateEarnedSalary({
      monthlySalary,
      dailySalary,
      eligibleDays,
      absentDays,
      daysInMonth,
    });

    const overtimePay = roundMoney(overtimeHours * overtimeHourlyRate);

    const [bonusRows] = await connection.execute<RowDataPacket[]>(
      `SELECT COALESCE(SUM(bonus_amount), 0) AS bonus_amount
       FROM employee_salary_bonuses
       WHERE employee_id = ?
         AND bonus_month = ?`,
      [employeeId, salaryMonth],
    );

    const bonusAmount = Number(bonusRows[0]?.bonus_amount || 0);

    const earnedSalary = roundMoney(
      calculation.earnedSalary + overtimePay + bonusAmount,
    );

    const [transactionRows] = await connection.execute<RowDataPacket[]>(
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
      [employeeId, salaryMonth],
    );

    const salaryPaid = Number(transactionRows[0].salary_paid || 0);

    const advancePaid = Number(transactionRows[0].advance_paid || 0);

    if (transactionType === "SALARY") {
      const remainingSalary = roundMoney(
        earnedSalary - advancePaid - salaryPaid,
      );

      if (amount > remainingSalary + 0.001) {
        await connection.rollback();
        transactionStarted = false;

        return NextResponse.json(
          {
            message: "Salary payment exceeds the remaining payable amount.",
            remainingSalary: Math.max(0, remainingSalary),
          },
          { status: 400 },
        );
      }
    }

    const [insertResult] = await connection.execute<ResultSetHeader>(
      `INSERT INTO employee_salary_transactions (
        employee_id,
        transaction_type,
        amount,
        payment_date,
        payment_method,
        salary_month,
        notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        employeeId,
        transactionType,
        amount,
        paymentDate,
        paymentMethod,
        salaryMonth,
        notes,
      ],
    );

    await connection.execute(
      `DELETE FROM employee_salary_report_hidden
       WHERE employee_id = ?
         AND salary_month = ?`,
      [employeeId, salaryMonth],
    );

    await connection.commit();
    transactionStarted = false;

    return NextResponse.json(
      {
        success: true,

        message:
          transactionType === "SALARY"
            ? "Salary payment recorded successfully."
            : "Advance payment recorded successfully.",

        transactionId: insertResult.insertId,

        baseEarnedSalary: calculation.earnedSalary,
        overtimeHours: roundMoney(overtimeHours),
        overtimeHourlyRate,
        overtimePay,
        bonusAmount,
        earnedSalary,

        calculatedDailyRate: calculation.dailyRate,
        absentDays,
        absentDeduction: calculation.absentDeduction,
      },
      { status: 201 },
    );
  } catch (error) {
    if (transactionStarted) {
      await connection.rollback();
    }

    console.error("Employee salary POST error:", error);

    return NextResponse.json(
      { message: "Failed to record employee payment." },
      { status: 500 },
    );
  } finally {
    connection.release();
  }
}