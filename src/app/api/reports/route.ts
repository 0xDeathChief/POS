
import { NextRequest, NextResponse } from "next/server";
import { RowDataPacket } from "mysql2/promise";
import { db } from "@/lib/db";

type DateParams = string[];

function dateConditions(
  column: string,
  startDate: string | null,
  endDate: string | null,
  params: DateParams
) {
  const conditions: string[] = [];

  if (startDate) {
    conditions.push(`${column} >= ?`);
    params.push(startDate);
  }

  if (endDate) {
    conditions.push(`${column} < DATE_ADD(?, INTERVAL 1 DAY)`);
    params.push(endDate);
  }

  return conditions.length
    ? ` AND ${conditions.join(" AND ")}`
    : "";
}

function numberValue(value: unknown): number {
  return Number(value || 0);
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");

    const datePattern = /^\d{4}-\d{2}-\d{2}$/;

    if (
      (startDate && !datePattern.test(startDate)) ||
      (endDate && !datePattern.test(endDate))
    ) {
      return NextResponse.json(
        { message: "Invalid date format. Use YYYY-MM-DD." },
        { status: 400 }
      );
    }

    if (startDate && endDate && startDate > endDate) {
      return NextResponse.json(
        { message: "Start date cannot be after end date." },
        { status: 400 }
      );
    }

    // =====================================================
    // 1. SALES SUMMARY
    // =====================================================

    const salesParams: DateParams = [];

    const salesDateFilter = dateConditions(
      "s.created_at",
      startDate,
      endDate,
      salesParams
    );

    const salesWhere = `s.status <> 'VOID' ${salesDateFilter}`;

    const [summaryRows] = await db.execute<RowDataPacket[]>(
      `SELECT
        COUNT(*) AS totalInvoices,
        COALESCE(SUM(s.total), 0) AS totalSales,
        COALESCE(SUM(s.paid), 0) AS totalCollected,
        COALESCE(
          SUM(GREATEST(s.total - s.paid, 0)),
          0
        ) AS outstanding,
        COALESCE(AVG(s.total), 0) AS averageInvoice,
        COALESCE(SUM(s.discount), 0) AS totalDiscount
      FROM sales s
      WHERE ${salesWhere}`,
      salesParams
    );

    // =====================================================
    // 2. DAILY SALES
    // =====================================================

    const [dailyRows] = await db.execute<RowDataPacket[]>(
      `SELECT
        DATE(s.created_at) AS saleDate,
        COUNT(*) AS invoiceCount,
        COALESCE(SUM(s.total), 0) AS totalSales,
        COALESCE(SUM(s.paid), 0) AS totalCollected
      FROM sales s
      WHERE ${salesWhere}
      GROUP BY DATE(s.created_at)
      ORDER BY saleDate ASC`,
      salesParams
    );

    // =====================================================
    // 3. TOP-SELLING PRODUCTS
    // =====================================================

    const [productRows] = await db.execute<RowDataPacket[]>(
      `SELECT
        sl.item_name AS productName,
        COALESCE(SUM(sl.quantity), 0) AS totalQuantity,
        COALESCE(SUM(sl.line_total), 0) AS totalSales
      FROM sale_lines sl
      INNER JOIN sales s ON s.id = sl.sale_id
      WHERE ${salesWhere}
      GROUP BY sl.item_name
      ORDER BY totalQuantity DESC
      LIMIT 10`,
      salesParams
    );

    // =====================================================
    // 4. SERVICE JOB SUMMARY
    // =====================================================

    const jobParams: DateParams = [];

    const jobDateFilter = dateConditions(
      "created_at",
      startDate,
      endDate,
      jobParams
    );

    const [jobRows] = await db.execute<RowDataPacket[]>(
      `SELECT
        COUNT(*) AS totalJobs,

        COALESCE(SUM(status = 'Pending'), 0)
          AS pendingJobs,

        COALESCE(SUM(status = 'Scheduled'), 0)
          AS scheduledJobs,

        COALESCE(SUM(status = 'In Progress'), 0)
          AS inProgressJobs,

        COALESCE(SUM(status = 'Completed'), 0)
          AS completedJobs,

        COALESCE(SUM(status = 'Cancelled'), 0)
          AS cancelledJobs,

        COALESCE(
          SUM(
            CASE
              WHEN status = 'Completed' THEN total_cost
              ELSE 0
            END
          ),
          0
        ) AS completedServiceValue

      FROM service_jobs
      WHERE 1 = 1 ${jobDateFilter}`,
      jobParams
    );

    // =====================================================
    // 5. PROJECT PERFORMANCE
    // =====================================================

    const projectExpenseParams: DateParams = [];

    const projectExpenseDateFilter = dateConditions(
      "expense_date",
      startDate,
      endDate,
      projectExpenseParams
    );

    const projectAttendanceParams: DateParams = [];

    const projectAttendanceDateFilter = dateConditions(
      "attendance_date",
      startDate,
      endDate,
      projectAttendanceParams
    );

    const projectParams: DateParams = [];

    const projectDateFilter = dateConditions(
      "p.created_at",
      startDate,
      endDate,
      projectParams
    );

    const [projectRows] = await db.execute<RowDataPacket[]>(
      `SELECT
        p.id,
        p.project_code AS projectCode,
        p.project_name AS projectName,
        p.status,
        p.contract_amount AS contractAmount,
        p.estimated_budget AS estimatedBudget,

        COALESCE(e.totalExpenses, 0) AS totalExpenses,

        COALESCE(a.totalLaborCost, 0) AS totalLaborCost,

        (
          COALESCE(p.contract_amount, 0)
          - COALESCE(e.totalExpenses, 0)
          - COALESCE(a.totalLaborCost, 0)
        ) AS estimatedProfit,

        (
          COALESCE(e.totalExpenses, 0)
          + COALESCE(a.totalLaborCost, 0)
        ) AS totalProjectCost

      FROM projects p

      LEFT JOIN (
        SELECT
          project_id,
          SUM(total_amount) AS totalExpenses
        FROM project_expenses
        WHERE 1 = 1 ${projectExpenseDateFilter}
        GROUP BY project_id
      ) e ON e.project_id = p.id

      LEFT JOIN (
        SELECT
          project_id,
          SUM(wage_amount + overtime_amount) AS totalLaborCost
        FROM project_attendance
        WHERE 1 = 1 ${projectAttendanceDateFilter}
        GROUP BY project_id
      ) a ON a.project_id = p.id

      WHERE 1 = 1 ${projectDateFilter}

      ORDER BY p.created_at DESC`,
      [
        ...projectExpenseParams,
        ...projectAttendanceParams,
        ...projectParams,
      ]
    );

    const projectSummary = {
      totalProjects: projectRows.length,
      activeProjects: 0,
      planningProjects: 0,
      onHoldProjects: 0,
      completedProjects: 0,
      cancelledProjects: 0,
      totalContractValue: 0,
      totalEstimatedBudget: 0,
      totalExpenses: 0,
      totalLaborCost: 0,
      totalProjectCost: 0,
      estimatedProfit: 0,
    };

    for (const project of projectRows) {
      const status = String(project.status).toUpperCase();

      if (status === "ACTIVE") {
        projectSummary.activeProjects++;
      } else if (status === "PLANNING") {
        projectSummary.planningProjects++;
      } else if (status === "ON_HOLD") {
        projectSummary.onHoldProjects++;
      } else if (status === "COMPLETED") {
        projectSummary.completedProjects++;
      } else if (status === "CANCELLED") {
        projectSummary.cancelledProjects++;
      }

      projectSummary.totalContractValue += numberValue(
        project.contractAmount
      );

      projectSummary.totalEstimatedBudget += numberValue(
        project.estimatedBudget
      );

      projectSummary.totalExpenses += numberValue(
        project.totalExpenses
      );

      projectSummary.totalLaborCost += numberValue(
        project.totalLaborCost
      );

      projectSummary.totalProjectCost += numberValue(
        project.totalProjectCost
      );

      projectSummary.estimatedProfit += numberValue(
        project.estimatedProfit
      );
    }

    // =====================================================
    // 6. PROJECT EXPENSE SUMMARY
    // =====================================================

    const expenseParams: DateParams = [];

    const expenseDateFilter = dateConditions(
      "expense_date",
      startDate,
      endDate,
      expenseParams
    );

    const [expenseSummaryRows] = await db.execute<RowDataPacket[]>(
      `SELECT
        COUNT(*) AS totalExpenseEntries,

        COALESCE(SUM(total_amount), 0)
          AS totalExpenses,

        COALESCE(SUM(paid_amount), 0)
          AS totalPaid,

        COALESCE(
          SUM(GREATEST(total_amount - paid_amount, 0)),
          0
        ) AS totalUnpaid

      FROM project_expenses
      WHERE 1 = 1 ${expenseDateFilter}`,
      expenseParams
    );

    const expenseCategoryParams: DateParams = [];

    const expenseCategoryDateFilter = dateConditions(
      "expense_date",
      startDate,
      endDate,
      expenseCategoryParams
    );

    const [expenseCategoryRows] = await db.execute<RowDataPacket[]>(
      `SELECT
        category,
        COUNT(*) AS expenseCount,
        COALESCE(SUM(total_amount), 0) AS totalAmount,
        COALESCE(SUM(paid_amount), 0) AS paidAmount

      FROM project_expenses
      WHERE 1 = 1 ${expenseCategoryDateFilter}

      GROUP BY category
      ORDER BY totalAmount DESC`,
      expenseCategoryParams
    );

    // =====================================================
    // 7. PROJECT ATTENDANCE AND LABOUR
    // =====================================================

    const attendanceParams: DateParams = [];

    const attendanceDateFilter = dateConditions(
      "attendance_date",
      startDate,
      endDate,
      attendanceParams
    );

    const [attendanceRows] = await db.execute<RowDataPacket[]>(
      `SELECT
        COUNT(*) AS totalAttendanceRecords,

        COUNT(DISTINCT employee_id) AS totalEmployees,

        COALESCE(
          SUM(attendance_status = 'PRESENT'),
          0
        ) AS presentDays,

        COALESCE(
          SUM(attendance_status = 'ABSENT'),
          0
        ) AS absentDays,

        COALESCE(
          SUM(attendance_status = 'HALF_DAY'),
          0
        ) AS halfDays,

        COALESCE(
          SUM(attendance_status = 'OVERTIME'),
          0
        ) AS overtimeDays,

        COALESCE(SUM(overtime_hours), 0)
          AS totalOvertimeHours,

        COALESCE(SUM(wage_amount), 0)
          AS totalWages,

        COALESCE(SUM(overtime_amount), 0)
          AS totalOvertimeCost,

        COALESCE(
          SUM(wage_amount + overtime_amount),
          0
        ) AS totalLaborCost

      FROM project_attendance
      WHERE 1 = 1 ${attendanceDateFilter}`,
      attendanceParams
    );

    // =====================================================
    // 8. MATERIAL PURCHASE SUMMARY
    // =====================================================

    const purchaseParams: DateParams = [];

    const purchaseDateFilter = dateConditions(
      "purchase_date",
      startDate,
      endDate,
      purchaseParams
    );

    const [purchaseRows] = await db.execute<RowDataPacket[]>(
      `SELECT
        COUNT(*) AS totalPurchases,

        COALESCE(SUM(subtotal), 0)
          AS totalPurchaseSubtotal,

        COALESCE(SUM(discount), 0)
          AS totalPurchaseDiscount,

        COALESCE(SUM(total_amount), 0)
          AS totalPurchaseAmount,

        COALESCE(SUM(paid_amount), 0)
          AS totalPurchasePaid,

        COALESCE(
          SUM(GREATEST(total_amount - paid_amount, 0)),
          0
        ) AS totalPurchaseDue

      FROM material_purchases
      WHERE status <> 'CANCELLED'
      ${purchaseDateFilter}`,
      purchaseParams
    );

    // =====================================================
    // 9. INVENTORY AND MATERIAL STOCK
    // =====================================================

    const [inventoryRows] = await db.execute<RowDataPacket[]>(
      `SELECT
        COUNT(*) AS totalMaterials,

        COALESCE(
          SUM(current_stock <= minimum_stock),
          0
        ) AS lowStockMaterials,

        COALESCE(
          SUM(current_stock = 0),
          0
        ) AS outOfStockMaterials,

        COALESCE(
          SUM(current_stock * average_cost),
          0
        ) AS inventoryValue

      FROM materials
      WHERE is_active = 1`
    );

    // =====================================================
    // 10. LOW STOCK MATERIAL LIST
    // =====================================================

    const [lowStockRows] = await db.execute<RowDataPacket[]>(
      `SELECT
        id,
        material_name AS materialName,
        material_code AS materialCode,
        category,
        unit,
        current_stock AS currentStock,
        minimum_stock AS minimumStock,
        average_cost AS averageCost

      FROM materials
      WHERE
        is_active = 1
        AND current_stock <= minimum_stock

      ORDER BY
        CASE
          WHEN current_stock = 0 THEN 0
          ELSE 1
        END,
        current_stock ASC

      LIMIT 10`
    );

    // =====================================================
    // 11. PROJECT EMPLOYEE ASSIGNMENTS
    // =====================================================

    const assignmentParams: DateParams = [];

    const assignmentDateFilter = dateConditions(
      "assigned_date",
      startDate,
      endDate,
      assignmentParams
    );

    const [assignmentRows] = await db.execute<RowDataPacket[]>(
      `SELECT
        COUNT(*) AS totalAssignments,

        COUNT(DISTINCT employee_id)
          AS assignedEmployees,

        COALESCE(
          SUM(status = 'ACTIVE'),
          0
        ) AS activeAssignments,

        COALESCE(
          SUM(status = 'COMPLETED'),
          0
        ) AS completedAssignments,

        COALESCE(
          SUM(status = 'REMOVED'),
          0
        ) AS removedAssignments

      FROM project_employee_assignments
      WHERE 1 = 1 ${assignmentDateFilter}`,
      assignmentParams
    );

    // =====================================================
    // 12. FINAL RESPONSE
    // =====================================================

    return NextResponse.json({
      summary: summaryRows[0] || {},
      dailySales: dailyRows,
      topProducts: productRows,

      serviceJobs: jobRows[0] || {},

      projects: {
        summary: projectSummary,
        performance: projectRows,
      },

      projectExpenses: {
        summary: expenseSummaryRows[0] || {},
        categories: expenseCategoryRows,
      },

      attendance: attendanceRows[0] || {},

      assignments: assignmentRows[0] || {},

      materialPurchases: purchaseRows[0] || {},

      inventory: {
        summary: inventoryRows[0] || {},
        lowStock: lowStockRows,
      },
    });
  } catch (error) {
    console.error("Reports API error:", error);

    return NextResponse.json(
      {
        message: "Failed to load reports.",
        error:
          process.env.NODE_ENV === "development" &&
          error instanceof Error
            ? error.message
            : undefined,
      },
      { status: 500 }
    );
  }
}
