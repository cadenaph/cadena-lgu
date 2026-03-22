import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const attachments = (await db.query(`SELECT * FROM budget_attachments WHERE budget_id = $1 ORDER BY created_at DESC`, [id])).rows;
    return NextResponse.json({ attachments });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
