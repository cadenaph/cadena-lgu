import { NextResponse } from 'next/server';
import { BudgetRepository } from '@/repositories/BudgetRepository';
import { LedgerService } from '@/lib/ledgerService';
import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const department_id = formData.get('department_id') as string;
    const fiscal_year = Number(formData.get('fiscal_year'));
    const total_amount = Number(formData.get('total_amount'));
    const votes_required = Number(formData.get('votes_required') || 3);
    const actor_id = formData.get('actor_id') as string || 'SYSTEM';

    if (!department_id || !fiscal_year || !total_amount) {
      return NextResponse.json({ error: 'Missing required budget fields' }, { status: 400 });
    }

    const budget = await BudgetRepository.createProposal(department_id, fiscal_year, total_amount, votes_required);

    // Process file attachments
    const files = formData.getAll('attachments') as File[];
    const attachmentRecords: any[] = [];

    for (const file of files) {
      if (file && file.size > 0) {
        // Generate SHA-256 hash of file contents
        const arrayBuffer = await file.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);
        const hashBuffer = await globalThis.crypto.subtle.digest('SHA-256', arrayBuffer);
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        const fileHash = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');

        // Save physical file
        const uploadDir = path.join(process.cwd(), 'public', 'uploads');
        await fs.mkdir(uploadDir, { recursive: true });
        
        const fileExt = path.extname(file.name);
        const uniqueFilename = `${crypto.randomUUID()}${fileExt}`;
        const filePath = path.join(uploadDir, uniqueFilename);
        
        await fs.writeFile(filePath, buffer);
        const publicUrl = `/uploads/${uniqueFilename}`;

        const attachment = await BudgetRepository.addAttachment(
                  budget.id,
                  file.name,
                  fileHash,
                  publicUrl,
                  file.size,
                  file.type || 'application/octet-stream' // Add the fallback argument here
                );
        attachmentRecords.push(attachment);

        // Log each document hash to ledger
        await LedgerService.addRecord({
                    action_type: 'BUDGET_DOCUMENT_ATTACHED',
                    actor_id,
                    document_hash: fileHash,
                    payload: {
                      budget_id: budget.id,
                      file_name: file.name,
                      file_size: file.size
                    }
                  });
      }
    }

    // Track the proposal itself on ledger
    await LedgerService.addRecord({
            action_type: 'BUDGET_PROPOSAL',
            actor_id,
            payload: {
              budget_id: budget.id,
              department_id,
              fiscal_year,
              total_amount,
              votes_required,
              attachments_count: attachmentRecords.length,
              status: 'PROPOSED'
            }
          });

    return NextResponse.json({ success: true, budget, attachments: attachmentRecords });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
