import { NextResponse } from 'next/server';
import { FundReleaseRepository } from '@/repositories/FundReleaseRepository';
import { LedgerService } from '@/lib/ledgerService';

export async function POST(req: Request) {
  try {
    const { funds_id, actor_id, payment_receipt_hash } = await req.json();

    if (!funds_id) return NextResponse.json({ error: 'Missing funds_id' }, { status: 400 });

    const fundsRequest = await FundReleaseRepository.findById(funds_id);

    if (!fundsRequest) {
      return NextResponse.json({ error: 'Funds request not found' }, { status: 404 });
    }

    if (fundsRequest.status !== 'DISBURSED') {
      return NextResponse.json({ error: 'Only disbursed funds can be confirmed.' }, { status: 403 });
    }

    await FundReleaseRepository.updateStatus(funds_id, 'CONFIRMED');

    // Track on ledger
    await LedgerService.addRecord({
            action_type: 'FUNDS_CONFIRMED',
            actor_id: actor_id || 'SYSTEM',
            document_hash: payment_receipt_hash || null,
            payload: {
              funds_id,
              procurement_id: fundsRequest.procurement_id,
              amount: fundsRequest.requested_amount,
              status: 'CONFIRMED'
            }
          });

    return NextResponse.json({ success: true, message: 'Funds payment confirmed securely.' });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
