import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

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
      ORDER BY d.name ASC, f.tranche_number ASC, f.created_at DESC
    `)).rows;

    return NextResponse.json({ funds });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
