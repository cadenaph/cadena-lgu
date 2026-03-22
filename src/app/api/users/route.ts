import { NextResponse } from 'next/server';
import { UserRepository } from '@/repositories/UserRepository';
import { LedgerService } from '@/lib/ledgerService';

export async function GET() {
  try {
    const users = await UserRepository.findAll();
    return NextResponse.json({ users });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const { name, role, email, mobile, actor_id } = await req.json();

    if (!name || !role) {
      return NextResponse.json({ error: 'Name and role are required' }, { status: 400 });
    }
    if (!email && !mobile) {
      return NextResponse.json({ error: 'At least an email or mobile number is required' }, { status: 400 });
    }

    const user = await UserRepository.create(name, role, email, mobile);

    await LedgerService.addRecord({
            action_type: 'CREATE_USER',
            actor_id: actor_id || 'SYSTEM',
            payload: { user_id: user.id, name, role }
          });

    return NextResponse.json({ success: true, user });
  } catch (error) {
    if (error.message.includes('UNIQUE constraint failed')) {
      return NextResponse.json({ error: 'Email or mobile number already in use' }, { status: 400 });
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const { id, name, role, email, mobile, actor_id } = await req.json();

    if (!id || !name || !role) {
      return NextResponse.json({ error: 'ID, name, and role are required' }, { status: 400 });
    }
    if (!email && !mobile) {
      return NextResponse.json({ error: 'At least an email or mobile number is required' }, { status: 400 });
    }

    await UserRepository.update(id, name, role, email, mobile);

    await LedgerService.addRecord({
            action_type: 'UPDATE_USER',
            actor_id: actor_id || 'SYSTEM',
            payload: { user_id: id, name, role }
          });

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error.message.includes('UNIQUE constraint failed')) {
      return NextResponse.json({ error: 'Email or mobile number already in use' }, { status: 400 });
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { id, actor_id } = await req.json();
    if (!id) return NextResponse.json({ error: 'ID is required' }, { status: 400 });

    await UserRepository.delete(id);

    await LedgerService.addRecord({
            action_type: 'DELETE_USER',
            actor_id: actor_id || 'SYSTEM',
            payload: { user_id: id }
          });

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
