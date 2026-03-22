import { NextResponse } from 'next/server';
import { BudgetRepository } from '@/repositories/BudgetRepository';
import { LedgerService } from '@/lib/ledgerService';
import { ExecutiveRepository } from '@/repositories/ExecutiveRepository';
import crypto from 'crypto';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const resolvedParams = await params;
    const budgetId = resolvedParams.id;
    const { actor_id, vote, private_key } = await req.json();

    if (!actor_id || !vote || !private_key) {
      return NextResponse.json({ error: 'Missing actor_id, vote, or private_key' }, { status: 400 });
    }

    if (vote !== 'APPROVE' && vote !== 'REJECT') {
      return NextResponse.json({ error: 'Vote must be APPROVE or REJECT' }, { status: 400 });
    }

    const executive = await ExecutiveRepository.findById(actor_id);
    if (!executive) {
      return NextResponse.json({ error: 'Executive not found' }, { status: 404 });
    }

    let signature = '';
    try {
      signature = crypto.createSign('SHA256').update(vote).sign({
        key: private_key.replace(/\\n/g, '\n'),
        format: 'pem',
        type: 'pkcs8'
      }, 'hex');

      if (!executive.public_key) return NextResponse.json({ error: 'Executive cryptographic identity missing' }, { status: 401 });
      const isVerified = crypto.createVerify('SHA256').update(vote).verify(executive.public_key as string, signature, 'hex');
      if (!isVerified) throw new Error("Invalid Signature");
    } catch (cryptoErr) {
      return NextResponse.json({ error: 'Cryptographic signature verification failed. Please ensure your private key is correct.' }, { status: 401 });
    }

    const budget = await BudgetRepository.findById(budgetId);
    if (!budget) {
      return NextResponse.json({ error: 'Budget not found' }, { status: 404 });
    }

    if (budget.status !== 'PROPOSED') {
      return NextResponse.json({ error: 'Only proposed budgets can be voted on.' }, { status: 403 });
    }

    const existingVotes = await BudgetRepository.getVotes(budgetId);
    if (existingVotes.some(v => v.actor_id === actor_id)) {
      return NextResponse.json({ error: 'You have already voted on this budget' }, { status: 400 });
    }

    try {
      const voteRecord = await BudgetRepository.castVote(budgetId, actor_id, vote);

      // Track on ledger
      await LedgerService.addRecord({
                action_type: 'BUDGET_VOTE',
                actor_id: actor_id,
                payload: {
                  vote_id: voteRecord.id,
                  budget_id: budgetId,
                  vote: vote
                },
                digital_signature: signature
              });

      // Check if approval threshold is met
      const allVotes = await BudgetRepository.getVotes(budgetId);
      const approveCount = allVotes.filter(v => v.vote === 'APPROVE').length;

      if (approveCount >= budget.votes_required) {
        await BudgetRepository.updateStatus(budgetId, 'APPROVED');

        await LedgerService.addRecord({
                    action_type: 'BUDGET_AUTO_APPROVED',
                    actor_id: 'SYSTEM',
                    payload: {
                      budget_id: budgetId,
                      approve_count: approveCount,
                      votes_required: budget.votes_required,
                      status: 'APPROVED'
                    }
                  });

        return NextResponse.json({
          success: true,
          message: `Vote recorded. Budget has reached ${approveCount}/${budget.votes_required} approval votes and is now APPROVED.`,
          auto_approved: true
        });
      }

      return NextResponse.json({
        success: true,
        message: `Vote (${vote}) logged. ${approveCount}/${budget.votes_required} approval votes so far.`,
        auto_approved: false
      });
    } catch (err: any) {
      if (err.message && err.message.includes('UNIQUE constraint failed')) {
        return NextResponse.json({ error: 'You have already voted on this budget' }, { status: 400 });
      }
      throw err;
    }
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
