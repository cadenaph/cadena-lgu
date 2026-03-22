import { NextResponse } from 'next/server';
import { PositionRepository } from '@/repositories/PositionRepository';
import { LedgerService } from '@/lib/ledgerService';

export async function GET() {
  try {
    const positions = await PositionRepository.findAll();
    return NextResponse.json({ positions });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const { title, description, actor_id } = await req.json();
    if (!title) return NextResponse.json({ error: 'Title is required' }, { status: 400 });

    const position = await PositionRepository.create(title, description || null);

    await LedgerService.addRecord({
            action_type: 'CREATE_POSITION',
            actor_id: actor_id || 'SYSTEM',
            payload: { position_id: position.id, title }
          });

    return NextResponse.json({ success: true, position });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const { id, title, description, actor_id } = await req.json();
    if (!id || !title) return NextResponse.json({ error: 'id and title are required' }, { status: 400 });

    await PositionRepository.update(id, title, description || null);

    await LedgerService.addRecord({
            action_type: 'UPDATE_POSITION',
            actor_id: actor_id || 'SYSTEM',
            payload: { position_id: id, title }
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

    await PositionRepository.delete(id);

    await LedgerService.addRecord({
            action_type: 'DELETE_POSITION',
            actor_id: actor_id || 'SYSTEM',
            payload: { position_id: id }
          });

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
