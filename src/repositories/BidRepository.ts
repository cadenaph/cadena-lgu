import { db, pool } from '@/lib/db';
import { Bid } from '@/entities';
import crypto from 'crypto';

export class BidRepository {
  static async create(data: Partial<Bid>): Promise<Bid> {
    const id = crypto.randomUUID();
    await db.query(`
      INSERT INTO bids (id, procurement_id, vendor_id, amount, encrypted_payload, technical_proposal_hash, financial_proposal_hash)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
    `, [
      id, data.procurement_id, data.vendor_id, data.amount, data.encrypted_payload,
      data.technical_proposal_hash || null, data.financial_proposal_hash || null
    ]);

    return {
      ...data,
      id,
      is_winning_bid: false,
      is_deleted: false,
      created_at: new Date().toISOString()
    } as Bid;
  }

  static async findAllByProcurement(procurementId?: string): Promise<any[]> {
    let query = `
      SELECT b.*, v.company_name 
      FROM bids b
      JOIN vendors v ON b.vendor_id = v.id
      WHERE b.is_deleted = false
    `;
    const params: any[] = [];
    if (procurementId) {
      params.push(procurementId);
      query += ` AND b.procurement_id = $1`;
    }
    query += ` ORDER BY b.created_at DESC`;
    const res = await db.query(query, params);
    return res.rows;
  }

  static async softDelete(id: string): Promise<void> {
    await db.query(`UPDATE bids SET is_deleted = true WHERE id = $1`, [id]);
  }

  static async findById(id: string): Promise<Bid | undefined> {
    const res = await db.query(`SELECT * FROM bids WHERE id = $1 AND is_deleted = false`, [id]);
    return res.rows[0] as Bid | undefined;
  }

  static async hasVendorBid(procurementId: string, vendorId: string): Promise<boolean> {
    const res = await db.query(`SELECT 1 FROM bids WHERE procurement_id = $1 AND vendor_id = $2 AND is_deleted = false LIMIT 1`, [procurementId, vendorId]);
    return res.rows.length > 0;
  }

  static async evaluateMany(evaluations: { bid_id: string, tech_score: number, fin_score: number }[], procurement_id: string): Promise<void> {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      for (const e of evaluations) {
        await client.query(`
          UPDATE bids SET technical_score = $1, financial_score = $2 WHERE id = $3 AND procurement_id = $4
        `, [e.tech_score, e.fin_score, e.bid_id, procurement_id]);
      }
      await client.query(`UPDATE procurements SET status = 'EVALUATION' WHERE id = $1`, [procurement_id]);
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  static async awardWinner(procurementId: string, winningBidId: string): Promise<void> {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(`UPDATE bids SET is_winning_bid = false WHERE procurement_id = $1`, [procurementId]);
      await client.query(`UPDATE bids SET is_winning_bid = true WHERE id = $1 AND procurement_id = $2`, [winningBidId, procurementId]);
      await client.query(`UPDATE procurements SET status = 'AWARDED' WHERE id = $1`, [procurementId]);
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }
}
