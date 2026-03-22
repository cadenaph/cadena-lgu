import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const steps = (await db.query(`
      SELECT
        ps.step_key,
        ps.label,
        ps.executive_id,
        e.full_name   AS executive_name,
        e.public_key  AS executive_public_key,
        p.title       AS executive_position
      FROM pipeline_signatories ps
      LEFT JOIN executives e ON ps.executive_id = e.id
      LEFT JOIN positions p  ON e.position_id = p.id
      ORDER BY CASE ps.step_key
        WHEN 'PENDING_BAC'        THEN 1
        WHEN 'PENDING_INSPECTION' THEN 2
        WHEN 'PENDING_BUDGET'     THEN 3
        WHEN 'PENDING_ACCOUNTING' THEN 4
        WHEN 'PENDING_APPROVAL'   THEN 5
        WHEN 'PENDING_TREASURY'   THEN 6
        ELSE 99
      END
    `)).rows;

    const slots = (await db.query(`
      SELECT
        ms.id,
        ms.slot_label,
        ms.executive_id,
        ms.sort_order,
        e.full_name  AS executive_name,
        e.public_key AS executive_public_key,
        p.title      AS executive_position
      FROM pipeline_multisig_slots ms
      LEFT JOIN executives e ON ms.executive_id = e.id
      LEFT JOIN positions  p ON e.position_id = p.id
      ORDER BY ms.sort_order ASC
    `)).rows;

    return NextResponse.json({ steps, slots });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const { step_key, executive_id } = await req.json();

    if (!step_key) {
      return NextResponse.json({ error: 'step_key is required' }, { status: 400 });
    }

    await db.query(
      `UPDATE pipeline_signatories SET executive_id = $1, assigned_at = NOW() WHERE step_key = $2`,
      [executive_id || null, step_key]
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
