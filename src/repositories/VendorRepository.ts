import { db } from '@/lib/db';
import { Vendor } from '@/entities';
import crypto from 'crypto';

export class VendorRepository {
  static async create(user_id: string, company_name: string, registration_number: string, vendor_type: Vendor['vendor_type'] = 'Supplier'): Promise<Vendor> {
    const id = crypto.randomUUID();
    await db.query(`
      INSERT INTO vendors (id, user_id, company_name, registration_number, vendor_type, is_approved)
      VALUES ($1, $2, $3, $4, $5, false)
    `, [id, user_id, company_name, registration_number, vendor_type]);

    return {
      id,
      user_id,
      company_name,
      registration_number,
      vendor_type,
      did: null,
      public_key: null,
      is_approved: false,
      created_at: new Date().toISOString()
    };
  }

  static async findAll(): Promise<any[]> {
    const res = await db.query(`
      SELECT v.*, u.name as user_name, u.email as user_email
      FROM vendors v
      LEFT JOIN users u ON v.user_id = u.id
      ORDER BY v.created_at DESC
    `);
    return res.rows;
  }

  static async update(id: string, data: Partial<Vendor>): Promise<void> {
    const fields = [];
    const values = [];
    let i = 1;
    if (data.company_name !== undefined) {
      fields.push(`company_name = $${i++}`);
      values.push(data.company_name);
    }
    if (data.registration_number !== undefined) {
      fields.push(`registration_number = $${i++}`);
      values.push(data.registration_number);
    }
    if (data.vendor_type !== undefined) {
      fields.push(`vendor_type = $${i++}`);
      values.push(data.vendor_type);
    }

    if (fields.length > 0) {
      values.push(id);
      await db.query(`UPDATE vendors SET ${fields.join(', ')} WHERE id = $${i}`, values);
    }
  }

  static async approve(id: string): Promise<string> {
    const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
      modulusLength: 2048,
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' }
    });

    await db.query(`UPDATE vendors SET is_approved = true, public_key = $1 WHERE id = $2`, [publicKey, id]);

    return privateKey;
  }

  static async delete(id: string): Promise<void> {
    await db.query(`DELETE FROM vendors WHERE id = $1`, [id]);
  }
}
