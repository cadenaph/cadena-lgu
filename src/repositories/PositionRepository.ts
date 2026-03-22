import { db } from '@/lib/db';
import { Position } from '@/entities';
import crypto from 'crypto';

export class PositionRepository {
  static async findAll(): Promise<Position[]> {
    const res = await db.query(`SELECT * FROM positions ORDER BY sort_order ASC`);
    return res.rows as Position[];
  }

  static async create(title: string, description: string | null): Promise<Position> {
    const id = crypto.randomUUID();
    const maxOrderRes = await db.query(`SELECT MAX(sort_order) as max_order FROM positions`);
    const sort_order = (parseInt(maxOrderRes.rows[0]?.max_order) || 0) + 1;

    await db.query(`
      INSERT INTO positions (id, title, description, sort_order)
      VALUES ($1, $2, $3, $4)
    `, [id, title, description, sort_order]);

    return { id, title, description, sort_order, created_at: new Date().toISOString() };
  }

  static async update(id: string, title: string, description: string | null): Promise<void> {
    await db.query(`UPDATE positions SET title = $1, description = $2 WHERE id = $3`, [title, description, id]);
  }

  static async delete(id: string): Promise<void> {
    const usage = await db.query(`SELECT count(*) as count FROM executives WHERE position_id = $1`, [id]);
    if (parseInt(usage.rows[0].count) > 0) {
      throw new Error('Cannot delete a position that is still assigned to executives.');
    }
    await db.query(`DELETE FROM positions WHERE id = $1`, [id]);
  }
}
