import { db } from '@/lib/db';
import { Procurement } from '@/entities';
import crypto from 'crypto';
import { LedgerService } from '@/lib/ledgerService';

export class ProcurementRepository {
  static async create(data: Partial<Procurement>): Promise<Procurement> {
    const id = crypto.randomUUID();
    await db.query(`
      INSERT INTO procurements (
        id, department_id, title, description, abc, funding_source, 
        timeline_start, timeline_end, app_document_hash, tor_document_hash, status
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'POSTED')
    `, [
      id, data.department_id, data.title, data.description || null, data.abc, data.funding_source,
      data.timeline_start || null, data.timeline_end || null,
      data.app_document_hash || null, data.tor_document_hash || null
    ]);

    return {
      ...data,
      id,
      status: 'POSTED',
      created_at: new Date().toISOString()
    } as Procurement;
  }

  static async checkAndFailExpiredProcurements(): Promise<void> {
    // Auto-fail procurements whose deadline has passed but have 0 bids
    // We use CURRENT_TIMESTAMP securely executing inside PostgreSQL to guarantee timezone parity
    const updated = await db.query(`
      UPDATE procurements
      SET status = 'FAILED'
      WHERE status IN ('POSTED', 'BIDDING_OPEN')
        AND timeline_end < CURRENT_TIMESTAMP
        AND (SELECT COUNT(*) FROM bids WHERE bids.procurement_id = procurements.id) = 0
      RETURNING id
    `);

    if (updated.rows.length > 0) {
      for (const row of updated.rows) {
        // Log automatic system closure to the blockchain
        await LedgerService.addRecord({
          action_type: 'PROCUREMENT_FAILED_NO_BIDS',
          actor_id: 'SYSTEM',
          payload: {
            procurement_id: row.id,
            reason: 'Timeline expired with 0 bids received',
            status: 'FAILED'
          }
        });
      }
    }
  }

  static async findById(id: string): Promise<any | undefined> {
    await this.checkAndFailExpiredProcurements();
    
    const res = await db.query(`
      SELECT p.*, COUNT(b.id) as bid_count
      FROM procurements p
      LEFT JOIN bids b ON p.id = b.procurement_id
      WHERE p.id = $1
      GROUP BY p.id
    `, [id]);
    return res.rows[0];
  }

  static async findAll(): Promise<any[]> {
    await this.checkAndFailExpiredProcurements();

    const res = await db.query(`
      SELECT p.*, d.name as department_name, d.lgu_id as lgu_id, d.jurisdiction as jurisdiction, COUNT(b.id) as bid_count
      FROM procurements p
      LEFT JOIN departments d ON p.department_id = d.id
      LEFT JOIN bids b ON p.id = b.procurement_id
      GROUP BY p.id, d.name, d.lgu_id, d.jurisdiction
      ORDER BY p.created_at DESC
    `);
    return res.rows;
  }

  static async updateStatus(id: string, status: string): Promise<void> {
    await db.query(`UPDATE procurements SET status = $1 WHERE id = $2`, [status, id]);
  }

  static async updateNotice(
    id: string, actor_id: string, title: string, description: string,
    timeline_start: string, timeline_end: string, document_hash: string | null
  ): Promise<void> {
    // Write new state to active row
    await db.query(`
      UPDATE procurements 
      SET title = $1, description = $2, timeline_start = $3, timeline_end = $4
      WHERE id = $5
    `, [title, description, timeline_start, timeline_end, id]);

    // Write audit trail version
    await db.query(`
      INSERT INTO procurement_versions (
        id, procurement_id, edited_by, title, description, timeline_start, timeline_end, document_hash
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    `, [
      crypto.randomUUID(), id, actor_id, title, description,
      timeline_start, timeline_end, document_hash
    ]);
  }
}
