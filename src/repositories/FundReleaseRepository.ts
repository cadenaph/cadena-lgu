import { db } from '@/lib/db';
import { FundRelease } from '@/entities';
import crypto from 'crypto';

export class FundReleaseRepository {
  static async create(data: {
    procurement_id: string;
    vendor_id: string;
    requested_amount: number;
    tranche_number: number;
    tranche_type: 'MOBILIZATION' | 'MILESTONE' | 'COMPLETION' | 'RETENTION_RELEASE';
    completion_percentage?: number;
    bank_account?: string;
    invoice_number?: string;
    remarks?: string;
    document_url?: string;
  }): Promise<FundRelease> {
    const id = crypto.randomUUID();
    await db.query(`
      INSERT INTO funds_releases (
        id, procurement_id, vendor_id, requested_amount, status, 
        tranche_number, tranche_type, completion_percentage, 
        bank_account, invoice_number, remarks, document_url
      ) VALUES ($1, $2, $3, $4, 'PENDING_BAC', $5, $6, $7, $8, $9, $10, $11)
    `, [
      id, data.procurement_id, data.vendor_id, data.requested_amount, 
      data.tranche_number, data.tranche_type, data.completion_percentage || null,
      data.bank_account || null, data.invoice_number || null, data.remarks || null,
      data.document_url || null
    ]);

    return (await this.findById(id))!;
  }

  static async findById(id: string): Promise<FundRelease | undefined> {
    const res = await db.query(`SELECT * FROM funds_releases WHERE id = $1`, [id]);
    return res.rows[0] as FundRelease | undefined;
  }

  static async updateStatus(id: string, status: string): Promise<void> {
    await db.query(`UPDATE funds_releases SET status = $1 WHERE id = $2`, [status, id]);
  }
}
