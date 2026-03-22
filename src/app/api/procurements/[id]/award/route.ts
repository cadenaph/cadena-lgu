import { NextResponse } from 'next/server';
import { ProcurementRepository } from '@/repositories/ProcurementRepository';
import { BidRepository } from '@/repositories/BidRepository';
import { LedgerService } from '@/lib/ledgerService';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const resolvedParams = await params;
    const procurementId = resolvedParams.id;
    const { winning_bid_id, noa_document_hash, actor_id } = await req.json();

    if (!winning_bid_id) {
      return NextResponse.json({ error: 'winning_bid_id is required to award a contract' }, { status: 400 });
    }

    const procurement = await ProcurementRepository.findById(procurementId);
    if (!procurement) {
      return NextResponse.json({ error: 'Procurement not found' }, { status: 404 });
    }

    if (procurement.status !== 'EVALUATION') {
      return NextResponse.json({ error: 'Cannot award a contract unless it is in the EVALUATION stage (post-bidding).' }, { status: 403 });
    }

    await BidRepository.awardWinner(procurementId, winning_bid_id);

    // Track on ledger ensuring NOA hash is permanently pinned
    await LedgerService.addRecord({
            action_type: 'PROCUREMENT_AWARDED',
            actor_id: actor_id || 'SYSTEM',
            document_hash: noa_document_hash || null,
            payload: {
              procurement_id: procurementId,
              winning_bid_id,
              status: 'AWARDED'
            }
          });

    return NextResponse.json({ success: true, message: 'Contract officially awarded. Other bids locked.' });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
