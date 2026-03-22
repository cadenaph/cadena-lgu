import { NextResponse } from 'next/server';
import { BudgetRepository } from '@/repositories/BudgetRepository';
import { LedgerService } from '@/lib/ledgerService';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { actor_id } = await req.json();
    const resolvedParams = await params;
    const budgetId = resolvedParams.id;

    // Validate if the budget is in a PROPOSED state
    const budget = await BudgetRepository.findById(budgetId);
    if (!budget) {
      return NextResponse.json({ error: 'Budget not found' }, { status: 404 });
    }

    if (budget.status !== 'PROPOSED') {
      return NextResponse.json({ error: 'Only proposed budgets can be allocated.' }, { status: 403 });
    }

    // Allocate Budget
    await BudgetRepository.updateStatus(budgetId, 'APPROVED');

    // Track on ledger
    await LedgerService.addRecord({
            action_type: 'BUDGET_ALLOCATION',
            actor_id: actor_id || 'SYSTEM',
            payload: {
              budget_id: budgetId,
              department_id: budget.department_id,
              fiscal_year: budget.fiscal_year,
              status: 'APPROVED'
            }
          });

    return NextResponse.json({ success: true, message: 'Budget officially allocated successfully and locked in ledger.' });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
