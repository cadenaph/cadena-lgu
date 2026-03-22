import { NextResponse } from 'next/server';
import { LguRepository } from '@/repositories/LguRepository';
import { LedgerService } from '@/lib/ledgerService';
import { db } from '@/lib/db';

export async function POST(req: Request) {
  try {
    const { name, region, actor_id } = await req.json();

    if (!name || !region) {
      return NextResponse.json({ error: 'Missing name or region' }, { status: 400 });
    }

    const lgu = await LguRepository.create(name, region);

    // Track on ledger
    await LedgerService.addRecord({
            action_type: 'CREATE_LGU',
            actor_id: actor_id || 'SYSTEM',
            payload: { lgu_id: lgu.id, name, region }
          });

    return NextResponse.json({ success: true, lgu });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function GET() {
  try {
    const lgus = await LguRepository.findAll();
    return NextResponse.json({ lgus });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const { id, name, region } = await req.json();
    if (!id || !name || !region) {
      return NextResponse.json({ error: 'Missing id, name, or region' }, { status: 400 });
    }
    
    await db.query('UPDATE lgus SET name = $1, region = $2 WHERE id = $3', [name, region, id]);
    
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

