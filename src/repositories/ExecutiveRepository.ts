import { db } from '@/lib/db';
import { Executive } from '@/entities';
import crypto from 'crypto';

export class ExecutiveRepository {
  static async create(lgu_id: string, position_id: string, full_name: string, email: string | null, phone: string | null, committee_id: string | null, public_key: string): Promise<Executive> {
    const id = crypto.randomUUID();
    await db.query(`
      INSERT INTO executives (id, lgu_id, position_id, full_name, email, phone, committee_id, public_key)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    `, [id, lgu_id, position_id, full_name, email, phone, committee_id, public_key]);

    return { id, lgu_id, position_id, full_name, email, phone, committee_id, public_key, is_active: 1, created_at: new Date().toISOString() } as any;
  }

  static async findByLgu(lgu_id: string): Promise<any[]> {
    const res = await db.query(`
      SELECT e.*, p.title as position_title, p.sort_order, c.name as committee_name
      FROM executives e
      LEFT JOIN positions p ON e.position_id = p.id
      LEFT JOIN committees c ON e.committee_id = c.id
      WHERE e.lgu_id = $1
      ORDER BY p.sort_order ASC, e.full_name ASC
    `, [lgu_id]);
    return res.rows;
  }

  static async findById(id: string): Promise<Executive | undefined> {
    const res = await db.query(`SELECT * FROM executives WHERE id = $1`, [id]);
    return res.rows[0] as Executive | undefined;
  }

  static async update(id: string, position_id: string, full_name: string, email: string | null, phone: string | null, committee_id: string | null, public_key?: string): Promise<void> {
    if (public_key) {
      await db.query(`
        UPDATE executives SET position_id = $1, full_name = $2, email = $3, phone = $4, committee_id = $5, public_key = $6 WHERE id = $7
      `, [position_id, full_name, email, phone, committee_id, public_key, id]);
    } else {
      await db.query(`
        UPDATE executives SET position_id = $1, full_name = $2, email = $3, phone = $4, committee_id = $5 WHERE id = $6
      `, [position_id, full_name, email, phone, committee_id, id]);
    }
  }

  static async delete(id: string): Promise<void> {
    await db.query(`DELETE FROM executives WHERE id = $1`, [id]);
  }

  static async toggleActive(id: string): Promise<void> {
    await db.query(`UPDATE executives SET is_active = CASE WHEN is_active = 1 THEN 0 ELSE 1 END WHERE id = $1`, [id]);
  }
}
