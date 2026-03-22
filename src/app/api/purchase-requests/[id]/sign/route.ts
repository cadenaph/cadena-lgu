import { NextResponse } from 'next/server';
import { PurchaseRequestRepository } from '@/repositories/PurchaseRequestRepository';
import { LedgerService } from '@/lib/ledgerService';
import { ExecutiveRepository } from '@/repositories/ExecutiveRepository';
import crypto from 'crypto';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const resolvedParams = await params;
    const prId = resolvedParams.id;
    const { actor_id, private_key, action } = await req.json();

    if (!actor_id || !private_key || !action) {
      return NextResponse.json({ error: 'Missing actor_id, private_key, or action' }, { status: 400 });
    }

    const pr = await PurchaseRequestRepository.findById(prId);
    if (!pr) return NextResponse.json({ error: 'Purchase Request not found' }, { status: 404 });

    const executive = await ExecutiveRepository.findById(actor_id);
    if (!executive) {
      return NextResponse.json({ error: 'Executive not found' }, { status: 404 });
    }
    
    // Creating a deterministic signature payload
    const signaturePayload = `${prId}:${action}:${actor_id}`;
    let digital_signature = '';

    try {
      digital_signature = crypto.createSign('SHA256').update(signaturePayload).sign({
        key: private_key.replace(/\\n/g, '\n'),
        format: 'pem',
        type: 'pkcs8'
      }, 'hex');

      if (!executive.public_key) return NextResponse.json({ error: 'Executive cryptographic identity missing' }, { status: 401 });
      const isVerified = crypto.createVerify('SHA256').update(signaturePayload).verify(executive.public_key as string, digital_signature, 'hex');
      if (!isVerified) throw new Error("Invalid Signature");
    } catch (err) {
      return NextResponse.json({ error: 'Cryptographic signature verification failed. Invalid private key.' }, { status: 401 });
    }

    let nextStatus = '';
    let actorField = '';

    if (action === 'CERTIFY_BUDGET' && pr.status === 'PENDING_BUDGET') {
      await PurchaseRequestRepository.certifyBudget(prId, actor_id);
      nextStatus = 'BUDGET_CERTIFIED';
    } else if (action === 'BAC_FUNDS_CERTIFY' && pr.status === 'BUDGET_CERTIFIED') {
      await PurchaseRequestRepository.approveBac(prId, actor_id);
      nextStatus = 'BAC_APPROVED';
    } else if (action === 'INCLUDE_APP' && pr.status === 'BAC_APPROVED') {
      await PurchaseRequestRepository.includeInApp(prId, actor_id);
      nextStatus = 'APP_INCLUDED';
    } else if (action === 'REJECT') {
      await PurchaseRequestRepository.reject(prId);
      nextStatus = 'REJECTED';
    } else {
      return NextResponse.json({ error: `Invalid transition from ${pr.status} via ${action}` }, { status: 400 });
    }

    await LedgerService.addRecord({
            action_type: action,
            actor_id: actor_id,
            payload: {
              pr_id: prId,
              previous_status: pr.status,
              new_status: nextStatus
            },
            digital_signature
          });

    return NextResponse.json({ success: true, message: `Successfully executed ${action}`, nextStatus, digital_signature });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
