import { NextResponse } from 'next/server';
import { BidRepository } from '@/repositories/BidRepository';
import { LedgerService } from '@/lib/ledgerService';
import { db } from '@/lib/db';

export async function POST(req: Request) {
  try {
    const { procurement_id, evaluations, actor_id } = await req.json();

    if (!procurement_id || !evaluations || !Array.isArray(evaluations)) {
      return NextResponse.json({ error: 'Missing required evaluation details' }, { status: 400 });
    }

    await BidRepository.evaluateMany(evaluations, procurement_id);

    // Track evaluation in the decentralized ledger
    await LedgerService.addRecord({
      action_type: 'EVALUATE_BIDS',
      actor_id: actor_id || 'BAC_COMMITTEE',
      payload: {
        procurement_id,
        evaluations
      }
    });

    return NextResponse.json({ success: true, message: 'Bids evaluated successfully.' });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
