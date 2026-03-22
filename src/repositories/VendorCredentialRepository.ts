import { db } from '@/lib/db';
import { Vendor, VendorCredential, CredentialType } from '@/entities';
import crypto from 'crypto';

export class VendorCredentialRepository {
  /**
   * Generates a deterministic DID for the Vendor using their public key and registration details.
   */
  static generateDid(registration_number: string, public_key: string): string {
    const hash = crypto.createHash('sha256').update(`${registration_number}:${public_key}`).digest('hex');
    return `did:egov:${hash.substring(0, 40)}`;
  }

  static async addCredential(
    vendor_id: string, credential_type: CredentialType, document_hash: string,
    issued_by: string | null = null, expires_at: string | null = null
  ): Promise<VendorCredential> {
    const id = crypto.randomUUID();
    await db.query(`
      INSERT INTO vendor_credentials (id, vendor_id, credential_type, document_hash, issued_by, expires_at)
      VALUES ($1, $2, $3, $4, $5, $6)
    `, [id, vendor_id, credential_type, document_hash, issued_by, expires_at]);

    return {
      id, vendor_id, credential_type, document_hash, issued_by, expires_at,
      is_verified: false,
      created_at: new Date().toISOString()
    };
  }

  static async verifyCredential(id: string): Promise<void> {
    await db.query(`UPDATE vendor_credentials SET is_verified = true WHERE id = $1`, [id]);
  }

  static async getCredentialsByVendor(vendor_id: string): Promise<VendorCredential[]> {
    const res = await db.query(`SELECT * FROM vendor_credentials WHERE vendor_id = $1 ORDER BY created_at DESC`, [vendor_id]);
    return res.rows as VendorCredential[];
  }

  /**
   * KYC Authority executes this after reviewing all credentials.
   * Promotes the vendor to "approved", granting them a DID to bid.
   */
  static async approveVendor(vendor_id: string, registration_number: string, public_key: string): Promise<void> {
    const did = this.generateDid(registration_number, public_key);
    await db.query(`
      UPDATE vendors 
      SET is_approved = true, did = $1, public_key = $2
      WHERE id = $3
    `, [did, public_key, vendor_id]);
  }
}
