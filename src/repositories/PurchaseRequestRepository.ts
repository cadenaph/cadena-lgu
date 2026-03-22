import { db } from '@/lib/db';
import { PurchaseRequest, PurchaseRequestStatus } from '@/entities';
import crypto from 'crypto';

export class PurchaseRequestRepository {
  static async create(department_id: string, title: string, purpose: string, amount: number, document_hash: string | null = null, file_path: string | null = null, file_name: string | null = null): Promise<PurchaseRequest> {
    const id = crypto.randomUUID();
    await db.query(`
      INSERT INTO purchase_requests (id, department_id, title, purpose, amount, status, document_hash, file_path, file_name)
      VALUES ($1, $2, $3, $4, $5, 'PENDING_BUDGET', $6, $7, $8)
    `, [id, department_id, title, purpose, amount, document_hash, file_path, file_name]);

    return {
      id,
      department_id,
      title,
      purpose,
      amount,
      status: 'PENDING_BUDGET',
      budget_certified_by: null,
      bac_approved_by: null,
      app_inclusion_signed_by: null,
      document_hash,
      file_path,
      file_name,
      procurement_id: null,
      created_at: new Date().toISOString()
    };
  }

  static async findById(id: string): Promise<PurchaseRequest | undefined> {
    const res = await db.query(`SELECT * FROM purchase_requests WHERE id = $1`, [id]);
    return res.rows[0] as PurchaseRequest | undefined;
  }

  static async findAllByDepartment(department_id: string): Promise<PurchaseRequest[]> {
    const res = await db.query(`
      SELECT pr.*, d.name as dept_name, d.lgu_id as lgu_id 
      FROM purchase_requests pr
      LEFT JOIN departments d ON pr.department_id = d.id
      WHERE pr.department_id = $1 
      ORDER BY pr.created_at DESC
    `, [department_id]);
    return res.rows as PurchaseRequest[];
  }

  static async findAll(): Promise<any[]> {
    const res = await db.query(`
      SELECT pr.*, d.name as dept_name, d.lgu_id as lgu_id
      FROM purchase_requests pr
      LEFT JOIN departments d ON pr.department_id = d.id
      ORDER BY pr.created_at DESC
    `);
    return res.rows;
  }

  static async certifyBudget(id: string, actor_id: string): Promise<void> {
    await db.query(`UPDATE purchase_requests SET status = 'BUDGET_CERTIFIED', budget_certified_by = $1 WHERE id = $2`, [actor_id, id]);
  }

  static async approveBac(id: string, actor_id: string): Promise<void> {
    await db.query(`UPDATE purchase_requests SET status = 'BAC_APPROVED', bac_approved_by = $1 WHERE id = $2`, [actor_id, id]);
  }

  static async includeInApp(id: string, actor_id: string): Promise<void> {
    await db.query(`UPDATE purchase_requests SET status = 'APP_INCLUDED', app_inclusion_signed_by = $1 WHERE id = $2`, [actor_id, id]);
  }

  static async linkProcurement(id: string, procurement_id: string): Promise<void> {
    await db.query(`UPDATE purchase_requests SET procurement_id = $1 WHERE id = $2`, [procurement_id, id]);
  }

  static async reject(id: string): Promise<void> {
    await db.query(`UPDATE purchase_requests SET status = 'REJECTED' WHERE id = $1`, [id]);
  }
}
