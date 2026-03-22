import { db } from '@/lib/db';
import { Committee } from '@/entities';
import crypto from 'crypto';

export class CommitteeRepository {
  static async create(name: string, description: string | null): Promise<Committee> {
    const id = crypto.randomUUID();
    await db.query(`
      INSERT INTO committees (id, name, description)
      VALUES ($1, $2, $3)
    `, [id, name, description]);

    return { id, name, description, created_at: new Date().toISOString() };
  }

  static async findAll(): Promise<Committee[]> {
    const res = await db.query(`SELECT * FROM committees ORDER BY name ASC`);
    return res.rows as Committee[];
  }

  static async update(id: string, name: string, description: string | null): Promise<void> {
    await db.query(`
      UPDATE committees SET name = $1, description = $2 WHERE id = $3
    `, [name, description, id]);
  }

  static async delete(id: string): Promise<void> {
    const inUse = await db.query(`SELECT count(*) as count FROM executives WHERE committee_id = $1`, [id]);
    if (parseInt(inUse.rows[0].count) > 0) {
      throw new Error(`Cannot delete committee because it is assigned to ${inUse.rows[0].count} executive(s).`);
    }
    await db.query(`DELETE FROM committees WHERE id = $1`, [id]);
  }
}
