import { NextResponse } from 'next/server';
import { CommitteeRepository } from '@/repositories/CommitteeRepository';
import { LedgerService } from '@/lib/ledgerService';

export async function GET() {
  try {
    const committees = await CommitteeRepository.findAll();
    return NextResponse.json({ committees });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const { name, description, actor_id } = await req.json();
    if (!name) return NextResponse.json({ error: 'Name is required' }, { status: 400 });

    const committee = await CommitteeRepository.create(name, description || null);

    await LedgerService.addRecord({
            action_type: 'CREATE_COMMITTEE',
            actor_id: actor_id || 'SYSTEM',
            payload: { committee_id: committee.id, name }
          });

    return NextResponse.json({ success: true, committee });
  } catch (error) {
    if (error.message.includes('UNIQUE constraint failed')) {
      return NextResponse.json({ error: 'Committee name already exists' }, { status: 400 });
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const { id, name, description, actor_id } = await req.json();
    if (!id || !name) return NextResponse.json({ error: 'ID and Name are required' }, { status: 400 });

    await CommitteeRepository.update(id, name, description || null);

    await LedgerService.addRecord({
            action_type: 'UPDATE_COMMITTEE',
            actor_id: actor_id || 'SYSTEM',
            payload: { committee_id: id, name }
          });

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { id, actor_id } = await req.json();
    if (!id) return NextResponse.json({ error: 'ID is required' }, { status: 400 });

    await CommitteeRepository.delete(id);

    await LedgerService.addRecord({
            action_type: 'DELETE_COMMITTEE',
            actor_id: actor_id || 'SYSTEM',
            payload: { committee_id: id }
          });

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
