import { NextResponse } from 'next/server';
import { ProcurementQaRepository } from '@/repositories/ProcurementQaRepository';
import { LedgerService } from '@/lib/ledgerService';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const resolvedParams = await params;
    const procurementId = resolvedParams.id;
    const qa = await ProcurementQaRepository.findByProcurement(procurementId);
    return NextResponse.json({ qa });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const resolvedParams = await params;
    const procurementId = resolvedParams.id;
    const { action, vendor_id, question_payload, qa_id, answer_payload, actor_id } = await req.json();

    if (action === 'ASK_QUESTION') {
      if (!vendor_id || !question_payload) return NextResponse.json({ error: 'Missing logic' }, { status: 400 });

      const qa = await ProcurementQaRepository.postQuestion(procurementId, vendor_id, question_payload);

      await LedgerService.addRecord({
                action_type: 'PRE_BID_QUESTION_SUBMITTED',
                actor_id: vendor_id,
                payload: { qa_id: qa.id, question_hash: qa.question_hash }
              });
      return NextResponse.json({ success: true, qa });
    }

    if (action === 'ANSWER_QUESTION') {
      if (!qa_id || !answer_payload || !actor_id) return NextResponse.json({ error: 'Missing logic' }, { status: 400 });

      const qa = await ProcurementQaRepository.answerQuestion(qa_id, answer_payload, actor_id);

      await LedgerService.addRecord({
                action_type: 'PRE_BID_QUESTION_ANSWERED',
                actor_id: actor_id,
                payload: { qa_id: qa.id, answer_hash: qa.answer_hash }
              });
      return NextResponse.json({ success: true, qa });
    }

    return NextResponse.json({ error: 'Invalid Action' }, { status: 400 });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
