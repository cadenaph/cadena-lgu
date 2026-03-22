import { db } from '@/lib/db';
import { Department } from '@/entities';
import crypto from 'crypto';

export class DepartmentRepository {
  static async create(name: string, jurisdiction: string, lgu_id: string | null): Promise<Department> {
    const id = crypto.randomUUID();
    await db.query(`
      INSERT INTO departments (id, name, jurisdiction, lgu_id)
      VALUES ($1, $2, $3, $4)
    `, [id, name, jurisdiction, lgu_id]);

    return {
      id,
      name,
      jurisdiction: jurisdiction as any,
      lgu_id,
      created_at: new Date().toISOString(),
    };
  }

  static async findAll(): Promise<any[]> {
    const res = await db.query(`
      SELECT d.*, l.name as lgu_name 
      FROM departments d
      LEFT JOIN lgus l ON d.lgu_id = l.id
      ORDER BY d.created_at DESC
    `);
    return res.rows;
  }

  static async update(id: string, name: string, jurisdiction: string): Promise<void> {
    await db.query(`
      UPDATE departments 
      SET name = $1, jurisdiction = $2
      WHERE id = $3
    `, [name, jurisdiction, id]);
  }

  static async delete(id: string): Promise<void> {
    await db.query(`DELETE FROM departments WHERE id = $1`, [id]);
  }
}
