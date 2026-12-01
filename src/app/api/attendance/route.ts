import { NextRequest, NextResponse } from "next/server";
import type { RowDataPacket, ResultSetHeader } from "mysql2";
import { db } from "@/lib/db";

type AttendanceRow = RowDataPacket & {
  id: number;
  employee_id: number;
  employee_name: string;
  employee_code: string;
  department: string;
  attendance_date: string;
  check_in: string | null;
  check_out: string | null;
  overtime_start: string | null;
  overtime_end: string | null;
  status: "PRESENT" | "ABSENT" | "LATE" | "LEAVE";
  notes: string | null;
};

const allowedStatuses = ["PRESENT", "ABSENT", "LATE", "LEAVE"];

function validateOvertime(start: unknown, end: unknown) {
  const overtimeStart = typeof start === "string" ? start.trim() : "";

  const overtimeEnd = typeof end === "string" ? end.trim() : "";

  if (!overtimeStart && !overtimeEnd) {
    return {
      valid: true,
      start: null,
      end: null,
    };
  }

  if (!overtimeStart || !overtimeEnd) {
    return {
      valid: false,
      message: "Please enter both overtime start and end times.",
    };
  }

  const timePattern = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/;

  if (!timePattern.test(overtimeStart) || !timePattern.test(overtimeEnd)) {
    return {
      valid: false,
      message: "Invalid overtime time format.",
    };
  }

  const toMinutes = (time: string) => {
    const [hours, minutes] = time.split(":").map(Number);
    return hours * 60 + minutes;
  };

  if (toMinutes(overtimeEnd) <= toMinutes(overtimeStart)) {
    return {
      valid: false,
      message: "Overtime end time must be later than start time.",
    };
  }

  return {
    valid: true,
    start: overtimeStart,
    end: overtimeEnd,
  };
}

export async function GET(request: NextRequest) {
  try {
    const date = request.nextUrl.searchParams.get("date");

    let sql = `
      SELECT
        a.id,
        a.employee_id,
        e.full_name AS employee_name,
        e.employee_code,
        e.department,
        a.attendance_date,
        a.check_in,
        a.check_out,
        a.overtime_start,
        a.overtime_end,
        a.status,
        a.notes
      FROM employee_attendance a
      INNER JOIN employees e ON e.id = a.employee_id
    `;

    const params: string[] = [];

    if (date) {
      sql += " WHERE a.attendance_date = ?";
      params.push(date);
    }

    sql += " ORDER BY e.full_name ASC";

    const [rows] = await db.execute<AttendanceRow[]>(sql, params);

    return NextResponse.json({
      success: true,
      attendance: rows,
    });
  } catch (error) {
    console.error("Attendance GET error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to fetch attendance." },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const {
      employeeId,
      attendanceDate,
      checkIn,
      checkOut,
      overtimeStart,
      overtimeEnd,
      status,
      notes,
    } = body;

    const employeeIdNumber = Number(employeeId);

    if (!Number.isInteger(employeeIdNumber) || employeeIdNumber <= 0) {
      return NextResponse.json(
        { success: false, message: "Please select a valid employee." },
        { status: 400 },
      );
    }

    if (
      typeof attendanceDate !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(attendanceDate)
    ) {
      return NextResponse.json(
        { success: false, message: "Please provide a valid attendance date." },
        { status: 400 },
      );
    }

    if (!allowedStatuses.includes(status)) {
      return NextResponse.json(
        { success: false, message: "Invalid attendance status." },
        { status: 400 },
      );
    }

    const overtime = validateOvertime(overtimeStart, overtimeEnd);

    if (!overtime.valid) {
      return NextResponse.json(
        { success: false, message: overtime.message },
        { status: 400 },
      );
    }

    const [employeeRows] = await db.execute<RowDataPacket[]>(
      "SELECT id FROM employees WHERE id = ? LIMIT 1",
      [employeeIdNumber],
    );

    if (employeeRows.length === 0) {
      return NextResponse.json(
        { success: false, message: "Employee not found." },
        { status: 404 },
      );
    }

    await db.execute(
      `INSERT INTO employee_attendance
        (
          employee_id,
          attendance_date,
          check_in,
          check_out,
          overtime_start,
          overtime_end,
          status,
          notes
        )
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
        check_in = VALUES(check_in),
        check_out = VALUES(check_out),
        overtime_start = VALUES(overtime_start),
        overtime_end = VALUES(overtime_end),
        status = VALUES(status),
        notes = VALUES(notes)`,
      [
        employeeIdNumber,
        attendanceDate,
        checkIn || null,
        checkOut || null,
        overtime.start,
        overtime.end,
        status,
        typeof notes === "string" ? notes.trim() || null : null,
      ],
    );

    return NextResponse.json({
      success: true,
      message: "Attendance saved successfully.",
    });
  } catch (error) {
    console.error("Attendance POST error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to save attendance." },
      { status: 500 },
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();

    const {
      id,
      employeeId,
      attendanceDate,
      checkIn,
      checkOut,
      overtimeStart,
      overtimeEnd,
      status,
      notes,
    } = body;

    const attendanceId = Number(id);
    const employeeIdNumber = Number(employeeId);

    if (!Number.isInteger(attendanceId) || attendanceId <= 0) {
      return NextResponse.json(
        { success: false, message: "Invalid attendance ID." },
        { status: 400 },
      );
    }

    if (!Number.isInteger(employeeIdNumber) || employeeIdNumber <= 0) {
      return NextResponse.json(
        { success: false, message: "Please select a valid employee." },
        { status: 400 },
      );
    }

    if (
      typeof attendanceDate !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(attendanceDate)
    ) {
      return NextResponse.json(
        { success: false, message: "Please provide a valid attendance date." },
        { status: 400 },
      );
    }

    if (!allowedStatuses.includes(status)) {
      return NextResponse.json(
        { success: false, message: "Invalid attendance status." },
        { status: 400 },
      );
    }

    const overtime = validateOvertime(overtimeStart, overtimeEnd);

    if (!overtime.valid) {
      return NextResponse.json(
        { success: false, message: overtime.message },
        { status: 400 },
      );
    }

    const [employeeRows] = await db.execute<RowDataPacket[]>(
      "SELECT id FROM employees WHERE id = ? LIMIT 1",
      [employeeIdNumber],
    );

    if (employeeRows.length === 0) {
      return NextResponse.json(
        { success: false, message: "Employee not found." },
        { status: 404 },
      );
    }

    const [result] = await db.execute<ResultSetHeader>(
      `UPDATE employee_attendance
       SET employee_id = ?,
           attendance_date = ?,
           check_in = ?,
           check_out = ?,
           overtime_start = ?,
           overtime_end = ?,
           status = ?,
           notes = ?
       WHERE id = ?`,
      [
        employeeIdNumber,
        attendanceDate,
        checkIn || null,
        checkOut || null,
        overtime.start,
        overtime.end,
        status,
        typeof notes === "string" ? notes.trim() || null : null,
        attendanceId,
      ],
    );

    if (result.affectedRows === 0) {
      const [existingRows] = await db.execute<RowDataPacket[]>(
        "SELECT id FROM employee_attendance WHERE id = ? LIMIT 1",
        [attendanceId],
      );

      if (existingRows.length === 0) {
        return NextResponse.json(
          { success: false, message: "Attendance record not found." },
          { status: 404 },
        );
      }
    }

    return NextResponse.json({
      success: true,
      message: "Attendance updated successfully.",
    });
  } catch (error) {
    console.error("Attendance PUT error:", error);

    return NextResponse.json(
      {
        success: false,
        message:
          "Failed to update attendance. Check whether this employee already has a record for that date.",
      },
      { status: 500 },
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const body = await request.json();

    // Reset attendance for one employee
    if (body.action === "reset") {
      const employeeId = Number(body.employeeId);
      const resetType = body.resetType;

      if (!Number.isInteger(employeeId) || employeeId <= 0) {
        return NextResponse.json(
          { success: false, message: "Invalid employee." },
          { status: 400 },
        );
      }

      const [employeeRows] = await db.execute<RowDataPacket[]>(
        "SELECT id FROM employees WHERE id = ? LIMIT 1",
        [employeeId],
      );

      if (employeeRows.length === 0) {
        return NextResponse.json(
          { success: false, message: "Employee not found." },
          { status: 404 },
        );
      }

      let result: ResultSetHeader;

      if (resetType === "month") {
        const month = body.month;

        if (
          typeof month !== "string" ||
          !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)
        ) {
          return NextResponse.json(
            { success: false, message: "Invalid month." },
            { status: 400 },
          );
        }

        const startDate = `${month}-01`;
        const [year, monthNumber] = month.split("-").map(Number);

        const nextMonthDate = new Date(Date.UTC(year, monthNumber, 1));

        const endExclusive = nextMonthDate.toISOString().slice(0, 10);

        const [deleteResult] = await db.execute<ResultSetHeader>(
          `DELETE FROM employee_attendance
           WHERE employee_id = ?
           AND attendance_date >= ?
           AND attendance_date < ?`,
          [employeeId, startDate, endExclusive],
        );

        result = deleteResult;
      } else if (resetType === "range") {
        const { startDate, endDate } = body;

        const isValidDate = (value: unknown) => {
          if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
            return false;
          }

          const date = new Date(`${value}T00:00:00Z`);

          return (
            !Number.isNaN(date.getTime()) &&
            date.toISOString().slice(0, 10) === value
          );
        };

        if (!isValidDate(startDate) || !isValidDate(endDate)) {
          return NextResponse.json(
            { success: false, message: "Invalid date range." },
            { status: 400 },
          );
        }

        if (startDate > endDate) {
          return NextResponse.json(
            {
              success: false,
              message: "Start date cannot be later than end date.",
            },
            { status: 400 },
          );
        }

        const [deleteResult] = await db.execute<ResultSetHeader>(
          `DELETE FROM employee_attendance
           WHERE employee_id = ?
           AND attendance_date >= ?
           AND attendance_date < DATE_ADD(?, INTERVAL 1 DAY)`,
          [employeeId, startDate, endDate],
        );

        result = deleteResult;
      } else {
        return NextResponse.json(
          { success: false, message: "Invalid reset type." },
          { status: 400 },
        );
      }

      return NextResponse.json({
        success: true,
        message: `${result.affectedRows} attendance record(s) reset successfully.`,
        deletedCount: result.affectedRows,
      });
    }

    // Existing single-record deletion
    const attendanceId = Number(body.id);

    if (!Number.isInteger(attendanceId) || attendanceId <= 0) {
      return NextResponse.json(
        { success: false, message: "Invalid attendance ID." },
        { status: 400 },
      );
    }

    const [result] = await db.execute<ResultSetHeader>(
      "DELETE FROM employee_attendance WHERE id = ?",
      [attendanceId],
    );

    if (result.affectedRows === 0) {
      return NextResponse.json(
        { success: false, message: "Attendance record not found." },
        { status: 404 },
      );
    }

    return NextResponse.json({
      success: true,
      message: "Attendance deleted successfully.",
    });
  } catch (error) {
    console.error("Attendance DELETE error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to delete attendance." },
      { status: 500 },
    );
  }
}
