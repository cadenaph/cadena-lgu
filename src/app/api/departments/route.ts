import { NextResponse } from 'next/server';
import { DepartmentRepository } from '@/repositories/DepartmentRepository';
import { LedgerService } from '@/lib/ledgerService';

export async function POST(req: Request) {
  try {
    const { name, jurisdiction, actor_id } = await req.json();

    if (!name || !jurisdiction) {
      return NextResponse.json({ error: 'Missing name or jurisdiction' }, { status: 400 });
    }

    if (jurisdiction !== 'NATIONAL' && jurisdiction !== 'LOCAL') {
      return NextResponse.json({ error: 'Invalid jurisdiction' }, { status: 400 });
    }

    const assignedLguId = jurisdiction === 'LOCAL' ? 'lgu-default' : null;

    const department = await DepartmentRepository.create(name, jurisdiction, assignedLguId);

    // Track on ledger
    await LedgerService.addRecord({
            action_type: 'CREATE_DEPARTMENT',
            actor_id: actor_id || 'SYSTEM',
            payload: {
              department_id: department.id,
              name,
              jurisdiction,
              lgu_id: assignedLguId
            }
          });

    return NextResponse.json({ success: true, department });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function GET() {
  try {
    const departments = await DepartmentRepository.findAll();
    return NextResponse.json({ departments });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const { id, name, jurisdiction, actor_id } = await req.json();

    if (!id || !name || !jurisdiction) {
      return NextResponse.json({ error: 'Missing required department edit details' }, { status: 400 });
    }

    if (jurisdiction !== 'NATIONAL' && jurisdiction !== 'LOCAL') {
      return NextResponse.json({ error: 'Invalid jurisdiction' }, { status: 400 });
    }

    await DepartmentRepository.update(id, name, jurisdiction);

    await LedgerService.addRecord({
            action_type: 'UPDATE_DEPARTMENT',
            actor_id: actor_id || 'SYSTEM',
            payload: { department_id: id, name, jurisdiction }
          });

    return NextResponse.json({ success: true, message: 'Department updated' });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { id, actor_id } = await req.json();

    if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });

    await DepartmentRepository.delete(id);

    await LedgerService.addRecord({
            action_type: 'DELETE_DEPARTMENT',
            actor_id: actor_id || 'SYSTEM',
            payload: { department_id: id }
          });

    return NextResponse.json({ success: true, message: 'Department deleted.' });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
