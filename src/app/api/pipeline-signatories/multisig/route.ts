import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function PUT(req: Request) {
  try {
    const { id, executive_id, slot_label } = await req.json();

    if (!id) {
      return NextResponse.json({ error: 'Slot id is required' }, { status: 400 });
    }

    const updates: string[] = [];
    const params: any[] = [];

    if (executive_id !== undefined) {
      params.push(executive_id || null);
      updates.push(`executive_id = $${params.length}`);
    }
    if (slot_label !== undefined) {
      params.push(slot_label);
      updates.push(`slot_label = $${params.length}`);
    }

    if (updates.length === 0) {
      return NextResponse.json({ error: 'No fields to update' }, { status: 400 });
    }

    params.push(id);
    await db.query(
      `UPDATE pipeline_multisig_slots SET ${updates.join(', ')} WHERE id = $${params.length}`,
      params
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
