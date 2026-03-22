import { NextResponse } from 'next/server';
import { ProcurementRepository } from '@/repositories/ProcurementRepository';
import { BidRepository } from '@/repositories/BidRepository';
import { LedgerService } from '@/lib/ledgerService';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const resolvedParams = await params;
    const procurementId = resolvedParams.id;
    const procurement = await ProcurementRepository.findById(procurementId);

    if (!procurement) {
      return NextResponse.json({ error: 'Procurement not found' }, { status: 404 });
    }

    const bids = await BidRepository.findAllByProcurement(procurementId);
    return NextResponse.json({ procurement, bids });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const resolvedParams = await params;
    const procurementId = resolvedParams.id;
    const { evaluations, actor_id } = await req.json(); // Array of { bid_id, tech_score, fin_score }

    if (!Array.isArray(evaluations)) {
      return NextResponse.json({ error: 'Evaluations must be an array' }, { status: 400 });
    }

    const procurement = await ProcurementRepository.findById(procurementId);
    if (!procurement) {
      return NextResponse.json({ error: 'Procurement not found' }, { status: 404 });
    }

    const now = new Date().getTime();
    const deadline = procurement.timeline_end ? new Date(procurement.timeline_end).getTime() : 0;
    const isBiddingClosed = deadline > 0 && now >= deadline;

    if (!isBiddingClosed && procurement.status !== 'EVALUATION' && procurement.status !== 'BIDDING_CLOSED') {
      return NextResponse.json({ error: 'Cannot evaluate before bidding deadline has passed.' }, { status: 403 });
    }

    // Process Evaluations via Repository Transaction
    await BidRepository.evaluateMany(evaluations, procurementId);

    // Track on ledger
    await LedgerService.addRecord({
            action_type: 'PROCUREMENT_EVALUATION',
            actor_id: actor_id || 'SYSTEM',
            payload: {
              procurement_id: procurementId,
              evaluations,
              status: 'EVALUATION'
            }
          });

    return NextResponse.json({ success: true, message: 'Evaluations recorded and procurement status updated.' });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
