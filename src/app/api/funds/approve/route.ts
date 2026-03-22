import { NextResponse } from 'next/server';
import { FundReleaseRepository } from '@/repositories/FundReleaseRepository';
import { LedgerService } from '@/lib/ledgerService';

export async function POST(req: Request) {
  try {
    const { funds_id, actor_id } = await req.json();

    if (!funds_id) return NextResponse.json({ error: 'Missing funds_id' }, { status: 400 });

    const fundsRequest = await FundReleaseRepository.findById(funds_id);

    if (!fundsRequest) {
      return NextResponse.json({ error: 'Funds request not found' }, { status: 404 });
    }

    if (fundsRequest.status !== 'REQUESTED') {
      return NextResponse.json({ error: 'Only requested funds can be approved.' }, { status: 403 });
    }

    await FundReleaseRepository.updateStatus(funds_id, 'APPROVED');

    // Track on ledger
    await LedgerService.addRecord({
            action_type: 'FUNDS_APPROVED',
            actor_id: actor_id || 'SYSTEM',
            payload: {
              funds_id,
              procurement_id: fundsRequest.procurement_id,
              amount: fundsRequest.requested_amount,
              status: 'APPROVED'
            }
          });

    return NextResponse.json({ success: true, message: 'Funds request approved securely.' });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
