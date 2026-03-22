import { db } from '@/lib/db';
import { User } from '@/entities';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';

export class UserRepository {
  static async create(name: string, role: string, email: string | null, mobile: string | null): Promise<User> {
    if (!email && !mobile) throw new Error('At least an email or mobile number is required.');

    const id = crypto.randomUUID();
    const hash = bcrypt.hashSync('changeme123', 10);

    await db.query(`
      INSERT INTO users (id, name, role, email, mobile, password_hash, requires_password_change)
      VALUES ($1, $2, $3, $4, $5, $6, 1)
    `, [id, name, role, email || null, mobile || null, hash]);

    return { id, name, role: role as any, email: email || null, mobile: mobile || null, created_at: new Date().toISOString() };
  }

  static async findAll(): Promise<User[]> {
    const res = await db.query(`SELECT id, name, role, email, mobile, requires_password_change, created_at FROM users ORDER BY created_at DESC`);
    return res.rows as User[];
  }

  static async update(id: string, name: string, role: string, email: string | null, mobile: string | null): Promise<void> {
    if (!email && !mobile) throw new Error('At least an email or mobile number is required.');
    
    await db.query(`
      UPDATE users SET name = $1, role = $2, email = $3, mobile = $4 WHERE id = $5
    `, [name, role, email || null, mobile || null, id]);
  }

  static async delete(id: string): Promise<void> {
    await db.query(`DELETE FROM users WHERE id = $1`, [id]);
  }
}
