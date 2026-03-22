import { db } from '@/lib/db';
import crypto from 'crypto';

export interface Contract {
  id: string;
  procurement_id: string;
  vendor_id: string;
  contract_hash: string;
  mayor_signature: string;
  vendor_signature: string;
  performance_bond: number;
  bond_hash: string;
  status: 'AWAITING_SIGNATURE' | 'SIGNED';
  created_at: string;
}

export class ContractRepository {
  static async create(data: {
    procurement_id: string;
    vendor_id: string;
    contract_hash: string;
    mayor_signature: string;
    vendor_signature: string;
    performance_bond: number;
    bond_hash: string;
  }): Promise<Contract> {
    const id = crypto.randomUUID();
    await db.query(`
      INSERT INTO contracts (id, procurement_id, vendor_id, contract_hash, mayor_signature, vendor_signature, performance_bond, bond_hash, status)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'SIGNED')
    `, [
      id,
      data.procurement_id,
      data.vendor_id,
      data.contract_hash,
      data.mayor_signature,
      data.vendor_signature,
      data.performance_bond,
      data.bond_hash
    ]);

    return (await this.findById(id))!;
  }

  static async findById(id: string): Promise<Contract | undefined> {
    const res = await db.query('SELECT * FROM contracts WHERE id = $1', [id]);
    return res.rows[0] as Contract | undefined;
  }

  static async findByProcurement(procurement_id: string): Promise<Contract | undefined> {
    const res = await db.query('SELECT * FROM contracts WHERE procurement_id = $1', [procurement_id]);
    return res.rows[0] as Contract | undefined;
  }
}
