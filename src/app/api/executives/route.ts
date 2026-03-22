import { NextResponse } from 'next/server';
import { ExecutiveRepository } from '@/repositories/ExecutiveRepository';
import { LedgerService } from '@/lib/ledgerService';
import crypto from 'crypto';

export async function GET(req: Request) {
  try {
    const lgu_id = 'lgu-default';

    const executives = await ExecutiveRepository.findByLgu(lgu_id);
    return NextResponse.json({ executives });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const { position_id, full_name, email, phone, committee_id, actor_id } = await req.json();
    const lgu_id = 'lgu-default';
    
    if (!position_id || !full_name) {
      return NextResponse.json({ error: 'position_id and full_name are required' }, { status: 400 });
    }

    const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
      modulusLength: 2048,
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' }
    });

    const executive = await ExecutiveRepository.create(lgu_id, position_id, full_name, email || null, phone || null, committee_id || null, publicKey);

    await LedgerService.addRecord({
            action_type: 'CREATE_EXECUTIVE',
            actor_id: actor_id || 'SYSTEM',
            payload: { executive_id: executive.id, lgu_id, position_id, full_name }
          });

    return NextResponse.json({ success: true, executive, privateKey });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const { id, position_id, full_name, email, phone, committee_id, actor_id } = await req.json();
    if (!id || !position_id || !full_name) {
      return NextResponse.json({ error: 'id, position_id, and full_name are required' }, { status: 400 });
    }

    await ExecutiveRepository.update(id, position_id, full_name, email || null, phone || null, committee_id || null);

    await LedgerService.addRecord({
            action_type: 'UPDATE_EXECUTIVE',
            actor_id: actor_id || 'SYSTEM',
            payload: { executive_id: id, position_id, full_name }
          });

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { id, actor_id } = await req.json();
    if (!id) return NextResponse.json({ error: 'id is required' }, { status: 400 });

    await ExecutiveRepository.delete(id);

    await LedgerService.addRecord({
            action_type: 'DELETE_EXECUTIVE',
            actor_id: actor_id || 'SYSTEM',
            payload: { executive_id: id }
          });

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
