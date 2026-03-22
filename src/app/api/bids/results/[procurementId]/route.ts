import { NextResponse } from 'next/server';
import { BidRepository } from '@/repositories/BidRepository';

export async function GET(req: Request, { params }: { params: Promise<{ procurementId: string }> }) {
  try {
    const resolvedParams = await params;
    const procurementId = resolvedParams.procurementId;
    
    if (!procurementId) {
       return NextResponse.json({ error: 'Missing procurement ID' }, { status: 400 });
    }

    const bids = await BidRepository.findAllByProcurement(procurementId);
    
    // Sort descending by highest combined score, ensuring winning bid is highlighted properly
    const sortedBids = bids.sort((a, b) => {
      const aCombined = (a.technical_score || 0) + (a.financial_score || 0);
      const bCombined = (b.technical_score || 0) + (b.financial_score || 0);
      return bCombined - aCombined;
    });

    return NextResponse.json({ bids: sortedBids });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
