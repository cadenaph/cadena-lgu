import { NextResponse } from 'next/server';
import { BidRepository } from '@/repositories/BidRepository';
import { LedgerService } from '@/lib/ledgerService';

export async function POST(req: Request) {
  try {
    const { procurement_id, winning_bid_id, actor_id } = await req.json();

    if (!procurement_id || !winning_bid_id) {
      return NextResponse.json({ error: 'Missing procurement_id or winning_bid_id' }, { status: 400 });
    }

    const winningBid = await BidRepository.findById(winning_bid_id);
    if (!winningBid) {
      return NextResponse.json({ error: 'Winning bid payload not found' }, { status: 404 });
    }

    await BidRepository.awardWinner(procurement_id, winning_bid_id);

    // Track award in the decentralized ledger
    await LedgerService.addRecord({
            action_type: 'AWARD_CONTRACT',
            actor_id: actor_id || 'LOCAL_EXECUTIVE',
            payload: {
              procurement_id,
              winning_bid_id
            }
          });

    return NextResponse.json({ success: true, message: 'Contract awarded successfully.' });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
