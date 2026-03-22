import { NextResponse } from 'next/server';
import { ProcurementRepository } from '@/repositories/ProcurementRepository';
import { PurchaseRequestRepository } from '@/repositories/PurchaseRequestRepository';
import { LedgerService } from '@/lib/ledgerService';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      department_id, title, description, abc, funding_source,
      timeline_start, timeline_end, app_document_hash, tor_document_hash,
      actor_id, purchase_request_id
    } = body;

    if (!department_id || !title || !abc || !funding_source) {
      return NextResponse.json({ error: 'Missing required procurement fields' }, { status: 400 });
    }

    const procurement = await ProcurementRepository.create({
          department_id, title, description, abc, funding_source,
          timeline_start, timeline_end, app_document_hash, tor_document_hash
        });

    if (purchase_request_id) {
      await PurchaseRequestRepository.linkProcurement(purchase_request_id, procurement.id);
    }

    // Track on ledger
    await LedgerService.addRecord({
            action_type: 'CREATE_PROCUREMENT_PROJECT',
            actor_id: actor_id || 'SYSTEM',
            document_hash: app_document_hash || tor_document_hash || null,
            payload: {
              procurement_id: procurement.id,
              department_id,
              title,
              abc,
              funding_source,
              status: 'POSTED'
            }
          });

    return NextResponse.json({ success: true, procurement });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function GET() {
  try {
    const procurements = await ProcurementRepository.findAll();
    return NextResponse.json({ procurements });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
