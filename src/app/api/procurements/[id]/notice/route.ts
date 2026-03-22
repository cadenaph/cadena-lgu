import { NextResponse } from 'next/server';
import { ProcurementRepository } from '@/repositories/ProcurementRepository';
import { LedgerService } from '@/lib/ledgerService';
import crypto from 'crypto';

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const resolvedParams = await params;
    const procurementId = resolvedParams.id;
    const formData = await req.formData();

    const actor_id = formData.get('actor_id') as string;
    const title = formData.get('title') as string;
    const description = formData.get('description') as string;
    const timeline_start = formData.get('timeline_start') as string;
    const timeline_end = formData.get('timeline_end') as string;
    const document = formData.get('document') as File | null;

    if (!actor_id || !title || !timeline_start || !timeline_end) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const existing = await ProcurementRepository.findById(procurementId);
    if (!existing) return NextResponse.json({ error: 'Procurement Notice not found' }, { status: 404 });

    // Enforcing Business Rule: Cannot modify the notice details after the submission period ends
    if (existing.status !== 'PLANNING' && existing.status !== 'POSTED' && existing.status !== 'PRE_BID_CONFERENCE') {
      return NextResponse.json({ error: 'Cannot modify a notice that has progressed past the pre-bidding stages' }, { status: 400 });
    }

    let document_hash = null;
    if (document) {
      const arrayBuffer = await document.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      document_hash = crypto.createHash('sha256').update(buffer).digest('hex');
    }

    // 1. Update SQLite Store and track version trail
    await ProcurementRepository.updateNotice(
            procurementId, actor_id, title, description, timeline_start, timeline_end, document_hash
          );

    // 2. Immutably commit to the Blockchain Ledger
    await LedgerService.addRecord({
            action_type: 'UPDATE_BID_NOTICE',
            actor_id: actor_id,
            payload: {
              procurement_id: procurementId,
              title,
              description,
              timeline_start,
              timeline_end
            },
            document_hash: document_hash || undefined
          });

    return NextResponse.json({ success: true, message: 'Notice updated and version trail tracked securely.' });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
