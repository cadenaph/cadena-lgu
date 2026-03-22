import { db } from '@/lib/db';
import { ProcurementQA } from '@/entities';
import crypto from 'crypto';

export class ProcurementQaRepository {
  /**
   * Vendor submits a digital question
   */
  static async postQuestion(procurement_id: string, vendor_id: string, question_payload: string): Promise<ProcurementQA> {
    const id = crypto.randomUUID();
    const question_hash = crypto.createHash('sha256').update(question_payload).digest('hex');

    await db.query(`
      INSERT INTO procurement_qa (id, procurement_id, vendor_id, question_payload, question_hash)
      VALUES ($1, $2, $3, $4, $5)
    `, [id, procurement_id, vendor_id, question_payload, question_hash]);

    return (await this.findById(id)) as ProcurementQA;
  }

  /**
   * BAC / LGU Admin answers the question
   */
  static async answerQuestion(id: string, answer_payload: string, actor_id: string): Promise<ProcurementQA> {
    const answer_hash = crypto.createHash('sha256').update(answer_payload).digest('hex');
    const answered_at = new Date().toISOString();

    await db.query(`
      UPDATE procurement_qa 
      SET answer_payload = $1, answer_hash = $2, answered_by = $3, answered_at = $4
      WHERE id = $5
    `, [answer_payload, answer_hash, actor_id, answered_at, id]);

    return (await this.findById(id)) as ProcurementQA;
  }

  static async findById(id: string): Promise<ProcurementQA | undefined> {
    const res = await db.query(`SELECT * FROM procurement_qa WHERE id = $1`, [id]);
    return res.rows[0] as ProcurementQA | undefined;
  }

  static async findByProcurement(procurement_id: string): Promise<ProcurementQA[]> {
    const res = await db.query(`
      SELECT qa.*, v.company_name as vendor_name 
      FROM procurement_qa qa
      LEFT JOIN vendors v ON qa.vendor_id = v.id
      WHERE qa.procurement_id = $1 
      ORDER BY qa.created_at ASC
    `, [procurement_id]);
    return res.rows as ProcurementQA[];
  }
}
