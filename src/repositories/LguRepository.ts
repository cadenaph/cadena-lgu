import { db } from '@/lib/db';
import { Lgu } from '@/entities';
import crypto from 'crypto';

export class LguRepository {
  static async create(name: string, region: string): Promise<Lgu> {
    const id = crypto.randomUUID();
    await db.query(`
      INSERT INTO lgus (id, name, region)
      VALUES ($1, $2, $3)
    `, [id, name, region]);

    return {
      id,
      name,
      region,
      created_at: new Date().toISOString(),
    };
  }

  static async findAll(): Promise<Lgu[]> {
    const res = await db.query(`SELECT * FROM lgus ORDER BY created_at DESC`);
    return res.rows as Lgu[];
  }
}
