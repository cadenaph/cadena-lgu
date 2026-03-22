import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const currentYear = 2026;

    // 1. Total Budget for 2026 (Sum of all approved budgets for the given year)
    const budgetRes = (await db.query(`
      SELECT SUM(total_amount) as total_budget, SUM(utilized_amount) as utilized_budget
      FROM budgets 
      WHERE fiscal_year = $1 AND status = 'APPROVED'
    `, [currentYear])).rows[0] as any;

    const totalBudget = budgetRes?.total_budget || 0;
    
    // Accurate Utilization Calculation: Sum all successfully released funds from the pipeline
    const utilizedRes = (await db.query(`
      SELECT SUM(COALESCE(net_release_amount, requested_amount)) as exact_utilized
      FROM funds_releases
      WHERE status = 'RELEASED'
    `)).rows[0] as any;
    const utilizedBudget = utilizedRes?.exact_utilized || 0;

    // 2. Active Procurements Count
    const activeProcRes = (await db.query(`
      SELECT COUNT(*) as count 
      FROM procurements 
      WHERE status NOT IN ('PLANNING', 'COMPLETED', 'FAILED', 'REJECTED', 'DELETED')
    `)).rows[0] as any;

    // 3. Approved Vendors Count
    const vendorRes = (await db.query(`SELECT COUNT(*) as count FROM vendors WHERE is_approved = true`)).rows[0] as any;


    // 5. Department Count
    const deptRes = (await db.query(`SELECT COUNT(*) as count FROM departments`)).rows[0] as any;

    // --- GRAPH DATA ---

    // Graph 1: Budget Utilization (Simple utilized vs remaining)
    const budgetGraphData = [
      { name: 'Utilized', value: utilizedBudget, fill: '#8b5cf6' },    // purple
      { name: 'Remaining', value: Math.max(0, totalBudget - utilizedBudget), fill: '#06b6d4' } // cyan
    ];

    // Graph 2: Procurement Status Timeline
    const procStatusList = (await db.query(`
      SELECT status, COUNT(*) as count
      FROM procurements
      GROUP BY status
    `)).rows as any[];

    // Map these into a format friendly for Recharts (BarChart or PieChart)
    // We clean up snake_case for presentation
    const procGraphData = procStatusList.map(item => ({
      name: item.status.replace(/_/g, ' '),
      count: item.count
    }));

    // Graph 3: Budget Allocation by Department (Approved vs Pending)
    const budgetByDeptRaw = (await db.query(`
      SELECT d.name as department_name, 
             SUM(CASE WHEN b.status = 'APPROVED' THEN b.total_amount ELSE 0 END) as approved_budget,
             SUM(CASE WHEN b.status = 'PENDING' THEN b.total_amount ELSE 0 END) as pending_budget
      FROM departments d
      LEFT JOIN budgets b ON d.id = b.department_id AND b.fiscal_year = $1
      GROUP BY d.id, d.name
    `, [currentYear])).rows as any[];

    const budgetAllocationData = budgetByDeptRaw.map(item => ({
      name: item.department_name,
      approved: item.approved_budget || 0,
      pending: item.pending_budget || 0
    }));

    // Graph 4: Fund Releases per Project (with Department label)
    const fundsByProjectRaw = (await db.query(`
      SELECT p.title as project_title, d.name as department_name, 
             SUM(COALESCE(fr.net_release_amount, fr.requested_amount, 0)) as total_released
      FROM funds_releases fr
      JOIN procurements p ON fr.procurement_id = p.id
      JOIN departments d ON p.department_id = d.id
      WHERE fr.status = 'RELEASED'
      GROUP BY p.id, p.title, d.name
      ORDER BY total_released DESC
    `)).rows as any[];

    const fundReleasesData = fundsByProjectRaw.map(item => ({
      name: item.project_title,
      department: item.department_name,
      amount: item.total_released || 0
    }));

    // Graph 5: Released vs Overall Awarded
    const awardedRes = (await db.query(`
      SELECT SUM(b.amount) as total_awarded
      FROM procurements p
      JOIN bids b ON p.id = b.procurement_id
      WHERE p.status IN ('AWARDED', 'NTP_ISSUED', 'COMPLETED') AND b.is_winning_bid = true
    `)).rows[0] as any;
    const totalAwarded = awardedRes?.total_awarded || 0;

    const awardedVsReleasedData = [
      { name: 'Disbursed To Vendors', value: utilizedBudget, fill: '#10b981' }, // green
      { name: 'Awaiting Pipeline', value: Math.max(0, totalAwarded - utilizedBudget), fill: '#f59e0b' } // orange
    ];

    return NextResponse.json({
      metrics: {
        totalBudget2026: totalBudget,
        utilizedBudget: utilizedBudget,
        activeProcurements: parseInt(activeProcRes.count || '0', 10),
        approvedVendors: parseInt(vendorRes.count || '0', 10),
        totalDepartments: parseInt(deptRes.count || '0', 10)
      },
      charts: {
        budgetUtilization: budgetGraphData,
        procurementStatuses: procGraphData,
        budgetAllocations: budgetAllocationData,
        fundReleasesByProject: fundReleasesData,
        awardedVsReleased: awardedVsReleasedData
      }
    });

  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
