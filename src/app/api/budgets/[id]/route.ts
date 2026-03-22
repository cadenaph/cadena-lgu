import { NextResponse } from 'next/server';
import { BudgetRepository } from '@/repositories/BudgetRepository';
import { LedgerService } from '@/lib/ledgerService';

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const resolvedParams = await params;
    const budgetId = resolvedParams.id;
    const { total_amount, fiscal_year, votes_required, actor_id } = await req.json();

    if (!budgetId || !total_amount || !fiscal_year || !votes_required) {
      return NextResponse.json({ error: 'Missing required configuration fields to update this budget.' }, { status: 400 });
    }

    const existingBudget = await BudgetRepository.findById(budgetId);
    if (!existingBudget) return NextResponse.json({ error: 'Budget Proposal not found.' }, { status: 404 });
    if (existingBudget.status !== 'PROPOSED') return NextResponse.json({ error: 'Cannot edit budgets that are no longer in PROPOSED status.' }, { status: 400 });

    await BudgetRepository.updateProposal(budgetId, Number(fiscal_year), Number(total_amount), Number(votes_required));

    await LedgerService.addRecord({
            action_type: 'UPDATE_BUDGET_PROPOSAL',
            actor_id: actor_id || 'SYSTEM',
            payload: {
              budget_id: budgetId,
              previous_amount: existingBudget.total_amount,
              new_amount: total_amount,
              previous_fiscal_year: existingBudget.fiscal_year,
              new_fiscal_year: fiscal_year,
              previous_votes_required: existingBudget.votes_required,
              new_votes_required: votes_required
            }
          });

    return NextResponse.json({ success: true, message: 'Budget proposal permanently updated and recorded to the Immutable Ledger.' });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
