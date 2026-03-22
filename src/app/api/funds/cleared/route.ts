import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const funds = (await db.query(`
      SELECT 
        f.*,
        p.title as proc_title,
        p.department_id,
        d.name as department_name,
        d.lgu_id,
        d.jurisdiction,
        l.name as lgu_name
      FROM funds_releases f
      JOIN procurements p ON f.procurement_id = p.id
      JOIN departments d ON p.department_id = d.id
      LEFT JOIN lgus l ON d.lgu_id = l.id
      WHERE f.status = 'RELEASED'
      ORDER BY f.created_at DESC
    `)).rows as any[];

    // For each fund, fetch its ledger history to get approval dates
    for (const fund of funds) {
      const history = (await db.query(`
        SELECT timestamp, action_type, payload
        FROM blocks
        WHERE payload LIKE $1
        ORDER BY timestamp ASC
      `, [`%"fund_id":"${fund.id}"%`])).rows as any[];

      const parsedHistory = history.map(h => ({
        timestamp: h.timestamp,
        action_type: h.action_type,
        payload: JSON.parse(h.payload)
      }));

      fund.history = parsedHistory;
    }

    return NextResponse.json({ funds });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
