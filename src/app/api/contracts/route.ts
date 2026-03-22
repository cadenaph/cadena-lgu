import { NextResponse } from 'next/server';
import { ContractRepository } from '@/repositories/ContractRepository';
import { BidRepository } from '@/repositories/BidRepository';
import { FundReleaseRepository } from '@/repositories/FundReleaseRepository';
import { LedgerService } from '@/lib/ledgerService';
import { db } from '@/lib/db';

export async function POST(req: Request) {
  try {
    const data = await req.json();
    const {
      procurement_id,
      vendor_id,
      contract_hash,
      mayor_signature,
      vendor_signature,
      performance_bond,
      bond_hash
    } = data;

    if (!procurement_id || !vendor_id || !contract_hash || !mayor_signature || !vendor_signature || !performance_bond || !bond_hash) {
      return NextResponse.json({ error: 'Missing required contract or signature fields' }, { status: 400 });
    }

    const procurement = (await db.query('SELECT * FROM procurements WHERE id = $1', [procurement_id])).rows[0];
    if (!procurement) {
      return NextResponse.json({ error: 'Procurement not found' }, { status: 404 });
    }

    // Usually we would fetch the winning bid ID to get the exact amount 
    // Just find the vendor's winning bid
    const winningBid = (await db.query('SELECT * FROM bids WHERE procurement_id = $1 AND vendor_id = $2 AND is_winning_bid = true', [procurement_id, vendor_id])).rows[0] as any;
    if (!winningBid) {
      return NextResponse.json({ error: 'Winning bid not found for this vendor' }, { status: 404 });
    }

    // 1. Create the Contract Mapping
    const contract = await ContractRepository.create({
          procurement_id,
          vendor_id,
          contract_hash,
          mayor_signature,
          vendor_signature,
          performance_bond: parseFloat(performance_bond),
          bond_hash
        });

    // 2. Tranche 1: Mobilization Fund (15%)
    const mobilizationAmount = winningBid.amount * 0.15;
    await FundReleaseRepository.create({
            procurement_id, 
            vendor_id, 
            requested_amount: mobilizationAmount, 
            tranche_number: 1, 
            tranche_type: 'MOBILIZATION'
          });

    // 3. Update Procurement Status to represent signing
    await db.query('UPDATE procurements SET status = $1 WHERE id = $2', ['NTP_ISSUED', procurement_id]);

    // 4. Trace the action into the ledger
    await LedgerService.addRecord({
            action_type: 'CONTRACT_SIGNED',
            actor_id: vendor_id, // Vendor executed the final posting
            payload: {
              contract_id: contract.id,
              procurement_id,
              bond_amount: performance_bond
            }
          });

    return NextResponse.json({ success: true, contract });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
