import { NextResponse } from 'next/server';
import { BudgetRepository } from '@/repositories/BudgetRepository';

export async function GET() {
  try {
    const budgets = await BudgetRepository.findAll();
    return NextResponse.json({ budgets });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
