import { NextResponse } from 'next/server';
import { LedgerService } from '@/lib/ledgerService';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get('page') || '1', 10);
    const result = await LedgerService.getFullLedger(page, 10);
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const { action } = await req.json();

    if (action === 'VERIFY') {
      const result = await LedgerService.verifyChainIntegrity();
      return NextResponse.json({ success: true, validation: result });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
