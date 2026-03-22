import { NextResponse } from 'next/server';
import { PurchaseRequestRepository } from '@/repositories/PurchaseRequestRepository';
import { LedgerService } from '@/lib/ledgerService';
import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const department_id = searchParams.get('department_id');

    const prs = department_id
      ? await PurchaseRequestRepository.findAllByDepartment(department_id)
      : await PurchaseRequestRepository.findAll();

    return NextResponse.json({ purchase_requests: prs });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const department_id = formData.get('department_id') as string;
    const title = formData.get('title') as string;
    const purpose = formData.get('purpose') as string;
    const actor_id = formData.get('actor_id') as string;
    const amountStr = formData.get('amount') as string;
    const document = formData.get('document') as File | null;

    if (!department_id || !title || !purpose || !actor_id || !amountStr) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const amount = parseFloat(amountStr);
    if (isNaN(amount) || amount <= 0) {
      return NextResponse.json({ error: 'Invalid monetary amount specified' }, { status: 400 });
    }

    let document_hash = null;
    let document_path = null;
    let original_filename = null;

    if (document && document.size > 0) {
      const arrayBuffer = await document.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      document_hash = crypto.createHash('sha256').update(buffer).digest('hex');
      original_filename = document.name;

      const uploadDir = path.join(process.cwd(), 'public', 'uploads');
      await fs.mkdir(uploadDir, { recursive: true });
      
      const fileExt = path.extname(document.name);
      const uniqueFilename = `${crypto.randomUUID()}${fileExt}`;
      const filePath = path.join(uploadDir, uniqueFilename);
      
      await fs.writeFile(filePath, buffer);
      document_path = `/uploads/${uniqueFilename}`;
    }

    const pr = await PurchaseRequestRepository.create(department_id, title, purpose, amount, document_hash, document_path, original_filename);

    await LedgerService.addRecord({
            action_type: 'CREATE_PURCHASE_REQUEST',
            actor_id: actor_id,
            payload: { pr_id: pr.id, department_id, title, purpose, amount },
            document_hash: document_hash || undefined
          });

    return NextResponse.json({ success: true, pr });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
