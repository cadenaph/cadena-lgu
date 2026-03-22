import { NextResponse } from 'next/server';
import { VendorCredentialRepository } from '@/repositories/VendorCredentialRepository';
import { LedgerService } from '@/lib/ledgerService';
import crypto from 'crypto';
import { CredentialType } from '@/entities';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const resolvedParams = await params;
    const vendorId = resolvedParams.id;
    const formData = await req.formData();

    const credential_type = formData.get('credential_type') as CredentialType;
    const issued_by = formData.get('issued_by') as string;
    const expires_at = formData.get('expires_at') as string;
    const document = formData.get('document') as File | null;

    if (!credential_type || !document) {
      return NextResponse.json({ error: 'Missing fundamental credential data' }, { status: 400 });
    }

    const arrayBuffer = await document.arrayBuffer();
    const document_hash = crypto.createHash('sha256').update(Buffer.from(arrayBuffer)).digest('hex');

    const credential = await VendorCredentialRepository.addCredential(
          vendorId,
          credential_type,
          document_hash,
          issued_by || null,
          expires_at || null
        );

    await LedgerService.addRecord({
            action_type: 'VENDOR_CREDENTIAL_UPLOADED',
            actor_id: vendorId, // Simulating that the vendor submitted this
            payload: {
              vendor_id: vendorId,
              credential_id: credential.id,
              credential_type
            },
            document_hash
          });

    return NextResponse.json({ success: true, credential });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const resolvedParams = await params;
    const credentials = await VendorCredentialRepository.getCredentialsByVendor(resolvedParams.id);
    return NextResponse.json({ credentials });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
