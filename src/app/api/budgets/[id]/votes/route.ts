import { NextResponse } from 'next/server';
import { BudgetRepository } from '@/repositories/BudgetRepository';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const resolvedParams = await params;
    const budgetId = resolvedParams.id;

    if (!budgetId) {
      return NextResponse.json({ error: 'Budget ID is required' }, { status: 400 });
    }

    const votes = await BudgetRepository.getVotes(budgetId);
    return NextResponse.json({ votes });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
