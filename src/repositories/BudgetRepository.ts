import { db } from '@/lib/db';
import { Budget, BudgetVote, BudgetAttachment } from '@/entities';
import crypto from 'crypto';

export class BudgetRepository {
  static async createProposal(
    department_id: string,
    fiscal_year: number,
    total_amount: number,
    votes_required: number = 3
  ): Promise<Budget> {
    const id = crypto.randomUUID();
    await db.query(`
      INSERT INTO budgets (id, department_id, fiscal_year, total_amount, votes_required, status)
      VALUES ($1, $2, $3, $4, $5, 'PROPOSED')
    `, [id, department_id, fiscal_year, total_amount, votes_required]);

    return {
      id,
      department_id,
      fiscal_year,
      total_amount,
      utilized_amount: 0,
      votes_required,
      status: 'PROPOSED',
      created_at: new Date().toISOString()
    };
  }

  static async findById(id: string): Promise<Budget | undefined> {
    const res = await db.query(`SELECT * FROM budgets WHERE id = $1`, [id]);
    return res.rows[0] as Budget | undefined;
  }

  static async findAll(): Promise<any[]> {
    const res = await db.query(`
      SELECT 
        b.*,
        d.name as dept_name,
        d.jurisdiction,
        d.lgu_id,
        (SELECT COUNT(*) FROM budget_votes bv WHERE bv.budget_id = b.id AND bv.vote = 'APPROVE') as approve_count,
        (SELECT COUNT(*) FROM budget_votes bv WHERE bv.budget_id = b.id AND bv.vote = 'REJECT') as reject_count
      FROM budgets b
      LEFT JOIN departments d ON b.department_id = d.id
      ORDER BY b.created_at DESC
    `);
    return res.rows;
  }

  static async updateStatus(id: string, status: string): Promise<void> {
    await db.query(`UPDATE budgets SET status = $1 WHERE id = $2`, [status, id]);
  }

  static async updateProposal(id: string, fiscal_year: number, total_amount: number, votes_required: number): Promise<void> {
    await db.query(`
      UPDATE budgets 
      SET fiscal_year = $1, total_amount = $2, votes_required = $3
      WHERE id = $4 AND status = 'PROPOSED'
    `, [fiscal_year, total_amount, votes_required, id]);
  }

  static async castVote(budget_id: string, actor_id: string, vote: string): Promise<BudgetVote> {
    const id = crypto.randomUUID();
    await db.query(`
      INSERT INTO budget_votes (id, budget_id, actor_id, vote)
      VALUES ($1, $2, $3, $4)
    `, [id, budget_id, actor_id, vote]);

    return {
      id,
      budget_id,
      actor_id,
      vote: vote as any,
      created_at: new Date().toISOString()
    };
  }

  static async getVotes(budget_id: string): Promise<BudgetVote[]> {
    const res = await db.query(`SELECT * FROM budget_votes WHERE budget_id = $1 ORDER BY created_at DESC`, [budget_id]);
    return res.rows as BudgetVote[];
  }

  static async addAttachment(budget_id: string, file_name: string, file_hash: string, file_path: string | null, file_size: number, mime_type: string): Promise<BudgetAttachment> {
    const id = crypto.randomUUID();
    await db.query(`
      INSERT INTO budget_attachments (id, budget_id, file_name, file_hash, file_path, file_size, mime_type)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
    `, [id, budget_id, file_name, file_hash, file_path, file_size, mime_type]);

    return {
      id,
      budget_id,
      file_name,
      file_hash,
      file_path,
      file_size,
      mime_type,
      created_at: new Date().toISOString()
    };
  }

  static async getAttachments(budget_id: string): Promise<BudgetAttachment[]> {
    const res = await db.query(`SELECT * FROM budget_attachments WHERE budget_id = $1 ORDER BY created_at DESC`, [budget_id]);
    return res.rows as BudgetAttachment[];
  }
}
