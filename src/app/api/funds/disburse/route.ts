import { NextResponse } from 'next/server';
import { FundReleaseRepository } from '@/repositories/FundReleaseRepository';
import { LedgerService } from '@/lib/ledgerService';

export async function POST(req: Request) {
  try {
    const { funds_id, actor_id, document_hash } = await req.json();

    if (!funds_id) return NextResponse.json({ error: 'Missing funds_id' }, { status: 400 });

    const fundsRequest = await FundReleaseRepository.findById(funds_id);

    if (!fundsRequest) {
      return NextResponse.json({ error: 'Funds request not found' }, { status: 404 });
    }

    if (fundsRequest.status !== 'APPROVED') {
      return NextResponse.json({ error: 'Only approved funds can be disbursed.' }, { status: 403 });
    }

    await FundReleaseRepository.updateStatus(funds_id, 'DISBURSED');

    // Track on ledger
    await LedgerService.addRecord({
            action_type: 'FUNDS_DISBURSED',
            actor_id: actor_id || 'SYSTEM',
            document_hash: document_hash || null,
            payload: {
              funds_id,
              procurement_id: fundsRequest.procurement_id,
              amount: fundsRequest.requested_amount,
              status: 'DISBURSED'
            }
          });

    return NextResponse.json({ success: true, message: 'Funds disbursed securely.' });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
