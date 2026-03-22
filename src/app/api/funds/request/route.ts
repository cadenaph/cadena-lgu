import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { FundReleaseRepository } from '@/repositories/FundReleaseRepository';
import { LedgerService } from '@/lib/ledgerService';
import { apiError } from '@/lib/apiError';
import { writeFile, mkdir } from 'fs/promises';
import { join } from 'path';
import crypto from 'crypto';

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    
    // Extract standard fields
    const procurement_id = formData.get('procurement_id') as string;
    const vendor_id = formData.get('vendor_id') as string;
    const tranche_type = formData.get('tranche_type') as 'MILESTONE' | 'COMPLETION' | 'RETENTION_RELEASE';
    const completion_percentage = formData.get('completion_percentage') as string | null;
    const bank_account = formData.get('bank_account') as string | null;
    const invoice_number = formData.get('invoice_number') as string | null;
    const remarks = formData.get('remarks') as string | null;
    
    // Extract file
    const file = formData.get('document') as File | null;

    if (!procurement_id || !vendor_id || !tranche_type) {
      return NextResponse.json({ error: 'Missing required request fields' }, { status: 400 });
    }

    if (!['MILESTONE', 'COMPLETION', 'RETENTION_RELEASE'].includes(tranche_type)) {
      return NextResponse.json({ error: 'Vendors can only request Milestone, Completion, or Retention Release tranches.' }, { status: 403 });
    }

    // Locate the contract binding the vendor to this procurement
    const contract = (await db.query('SELECT * FROM contracts WHERE procurement_id = $1 AND vendor_id = $2 AND status = $3', [procurement_id, vendor_id, 'SIGNED'])).rows[0] as any;
    if (!contract) {
      return NextResponse.json({ error: 'No active signed contract found for this vendor and project.' }, { status: 404 });
    }

    // Determine the baseline contract valuation (from the winning bid)
    const winningBid = (await db.query('SELECT amount FROM bids WHERE procurement_id = $1 AND vendor_id = $2 AND is_winning_bid = true', [procurement_id, vendor_id])).rows[0] as any;
    if (!winningBid) {
      return NextResponse.json({ error: 'System architecture error: Winning Bid valuation lost.' }, { status: 500 });
    }

    // Check for duplicate tranche classification
    const duplicateCheck = (await db.query('SELECT id FROM funds_releases WHERE procurement_id = $1 AND tranche_type = $2', [procurement_id, tranche_type])).rows[0];
    if (duplicateCheck) {
      return NextResponse.json({ error: `A payment request for the ${tranche_type} classification has already been submitted for this contract.` }, { status: 400 });
    }

    // Count only vendor-requested tranches (excludes LGU-initiated types like MOBILIZATION)
    const VENDOR_TRANCHE_TYPES = ['MILESTONE', 'COMPLETION', 'RETENTION_RELEASE'];
    const existingVendorTranches = (await db.query(
      `SELECT count(*) as count FROM funds_releases WHERE procurement_id = $1 AND tranche_type = ANY($2)`,
      [procurement_id, VENDOR_TRANCHE_TYPES]
    )).rows[0] as any;
    const nextTrancheNumber = parseInt(existingVendorTranches.count || 0) + 1;

    // Check constraints: COMPLETION must come after MILESTONE, max 2 non-retention tranches
    if (tranche_type === 'COMPLETION') {
      const hasMilestone = (await db.query(
        `SELECT id FROM funds_releases WHERE procurement_id = $1 AND tranche_type = 'MILESTONE'`,
        [procurement_id]
      )).rows[0];
      if (!hasMilestone) {
        return NextResponse.json({ error: 'Cannot request Completion before Milestone.' }, { status: 403 });
      }
    }
    if (tranche_type !== 'RETENTION_RELEASE' && nextTrancheNumber > 2) {
      return NextResponse.json({ error: 'Maximum operating tranches exceeded for this contract.' }, { status: 403 });
    }

    // Compute Mathematical Request Split (50% for MILESTONE, 35% for COMPLETION, Dynamic for RETENTION_RELEASE)
    let requested_amount = 0;
    if (tranche_type === 'MILESTONE') {
      requested_amount = winningBid.amount * 0.50;
    } else if (tranche_type === 'COMPLETION') {
      requested_amount = winningBid.amount * 0.35;
    } else if (tranche_type === 'RETENTION_RELEASE') {
      const retentionSum = (await db.query('SELECT SUM(retention_amount) as total FROM funds_releases WHERE procurement_id = $1 AND status = $2', [procurement_id, 'RELEASED'])).rows[0] as any;
      requested_amount = retentionSum.total || 0;
      
      if (requested_amount <= 0) {
        return NextResponse.json({ error: 'No accumulated retention funds available to release.' }, { status: 403 });
      }
    }

    let document_url: string | undefined = undefined;

    if (file) {
      // Validate file type — only allow documents/images
      const ALLOWED_TYPES = ['application/pdf', 'image/png', 'image/jpeg', 'image/jpg'];
      const ALLOWED_EXTENSIONS = ['pdf', 'png', 'jpg', 'jpeg'];
      const extension = (file.name.split('.').pop() || '').toLowerCase();
      const MAX_SIZE_BYTES = 10 * 1024 * 1024; // 10MB

      if (!ALLOWED_TYPES.includes(file.type) || !ALLOWED_EXTENSIONS.includes(extension)) {
        return NextResponse.json(
          { error: 'Only PDF, PNG, and JPG files are accepted.' },
          { status: 400 }
        );
      }
      if (file.size > MAX_SIZE_BYTES) {
        return NextResponse.json(
          { error: 'File size must not exceed 10MB.' },
          { status: 400 }
        );
      }

      const buffer = Buffer.from(await file.arrayBuffer());
      const uploadDir = join(process.cwd(), 'private-uploads');
      try {
        await mkdir(uploadDir, { recursive: true });
      } catch (e) {
        // Ignore if directory exists
      }
      
      const hash = crypto.randomBytes(16).toString('hex');
      const filePath = join(uploadDir, `${hash}.${extension}`);
      await writeFile(filePath, buffer);
      document_url = `/secure-uploads/${hash}.${extension}`;
    }

    const fundRelease = await FundReleaseRepository.create({
          procurement_id, 
          vendor_id, 
          requested_amount, 
          tranche_number: nextTrancheNumber, 
          tranche_type,
          completion_percentage: completion_percentage ? parseFloat(completion_percentage) : undefined,
          bank_account: bank_account || undefined,
          invoice_number: invoice_number || undefined,
          remarks: remarks || undefined,
          document_url
        });

    await LedgerService.addRecord({
            action_type: `TRANCHE_${nextTrancheNumber}_REQUESTED`,
            actor_id: vendor_id,
            payload: {
              procurement_id,
              tranche_type,
              requested_amount,
              document_url
            }
          });

    return NextResponse.json({ success: true, fundRelease });
  } catch (error) {
    return apiError(error, 'funds-request');
  }
}
