import { NextResponse } from 'next/server';
import { ProcurementRepository } from '@/repositories/ProcurementRepository';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const procurement = await ProcurementRepository.findById(id);
    if (!procurement) {
      return NextResponse.json({ error: 'Procurement not found' }, { status: 404 });
    }
    return NextResponse.json({ procurement });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
