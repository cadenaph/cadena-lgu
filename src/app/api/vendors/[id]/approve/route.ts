import { NextResponse } from 'next/server';
import { VendorCredentialRepository } from '@/repositories/VendorCredentialRepository';
import { db } from '@/lib/db';
import { LedgerService } from '@/lib/ledgerService';
import { Vendor } from '@/entities';
import crypto from 'crypto';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const resolvedParams = await params;
    const vendorId = resolvedParams.id;
    const { action, actor_id } = await req.json();

    if (!action || !actor_id) {
      return NextResponse.json({ error: 'Missing action or actor_id' }, { status: 400 });
    }

    const vendor = (await db.query(`SELECT * FROM vendors WHERE id = $1`, [vendorId])).rows[0] as Vendor | undefined;
    if (!vendor) return NextResponse.json({ error: 'Vendor not found' }, { status: 404 });

    if (action === 'APPROVE') {
      // 1. Verify that all required credentials exist. 
      //    (In a real production system we check the specific types like SEC_DTI, TAX_CLEARANCE, etc)
      const credentials = await VendorCredentialRepository.getCredentialsByVendor(vendorId);
      if (credentials.length < 2) {
        return NextResponse.json({ error: 'Vendor must upload SEC/DTI and Tax Clearance before approval.' }, { status: 400 });
      }

      // 2. Mark credentials as verified
      await Promise.all(credentials.map(async (c) => await VendorCredentialRepository.verifyCredential(c.id)));

      // 3. Generate a distinct Asymmetric Keypair to act as the Vendor's future mechanism to seal bids
      //    (For MVP simplicity, we store the Public Key in the DB and return the Private Key strictly ONCE to the vendor)
      const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
        modulusLength: 2048,
        publicKeyEncoding: { type: 'spki', format: 'pem' },
        privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
      });

      // 4. Record Vendor Approval, assign DID, lock Public Key
      await VendorCredentialRepository.approveVendor(vendorId, vendor.registration_number, publicKey);

      const generatedDid = await VendorCredentialRepository.generateDid(vendor.registration_number, publicKey);

      // 5. Track on Ledger
      await LedgerService.addRecord({
        action_type: 'VENDOR_KYC_APPROVED_DID_ISSUED',
        actor_id: actor_id, // e.g., National Executive ID
        payload: { vendor_id: vendorId, did: generatedDid }
      });

      return NextResponse.json({
        success: true,
        message: 'Vendor Approved. DID generated.',
        did: generatedDid,
        publicKey,
        privateKey // IN MVP ONLY: This would be downloaded by the vendor explicitly as a .pem file
      });
    }

    return NextResponse.json({ error: 'Invalid Action' }, { status: 400 });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
