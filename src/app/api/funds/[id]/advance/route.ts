import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { LedgerService } from '@/lib/ledgerService';
import crypto from 'crypto';

// Sign a payload string using the given private key and verify it against the given public key.
function verifyKey(privateKeyPem: string, publicKeyPem: string, payload: string): boolean {
  const normalizedKey = privateKeyPem.replace(/\\n/g, '\n');
  const signature = crypto.createSign('SHA256').update(payload).sign(
    { key: normalizedKey, format: 'pem', type: 'pkcs8' },
    'hex'
  );
  return crypto.createVerify('SHA256').update(payload).verify(publicKeyPem, signature, 'hex');
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = await req.json();
    const { next_status, current_status, signatory_key, multisig_keys, ...updateFields } = body;

    if (!next_status) {
      return NextResponse.json({ error: 'next_status is required' }, { status: 400 });
    }

    const fund = (await db.query('SELECT * FROM funds_releases WHERE id = $1', [id])).rows[0] as any;
    if (!fund) {
      return NextResponse.json({ error: 'Fund release record not found' }, { status: 404 });
    }

    if (fund.status !== current_status) {
      return NextResponse.json({ error: 'Status conflict. Fund is already processed by another department.' }, { status: 409 });
    }

    // ── Signatory verification ────────────────────────────────────────
    const signatoryRow = (await db.query(
      `SELECT ps.step_key, ps.executive_id, e.full_name, e.public_key
       FROM pipeline_signatories ps
       LEFT JOIN executives e ON ps.executive_id = e.id
       WHERE ps.step_key = $1`,
      [current_status]
    )).rows[0] as any;

    // ── Multi-Sig (PENDING_APPROVAL) — always checked via slots ──────
    if (current_status === 'PENDING_APPROVAL') {
      const slots = (await db.query(
        `SELECT ms.id, ms.slot_label, ms.executive_id, e.full_name, e.public_key
         FROM pipeline_multisig_slots ms
         LEFT JOIN executives e ON ms.executive_id = e.id
         ORDER BY ms.sort_order`
      )).rows as any[];

      const assignedSlots = slots.filter(s => s.executive_id);
      if (assignedSlots.length === 0) {
        return NextResponse.json({ error: 'No signatories assigned to Multi-Sig slots. Configure them in Settings → Disbursement Signatories.' }, { status: 403 });
      }

      const keysMap: Record<string, string> = {};
      if (Array.isArray(multisig_keys)) {
        for (const entry of multisig_keys) {
          if (entry.slot_id && entry.private_key) keysMap[entry.slot_id] = entry.private_key;
        }
      }

      for (const slot of assignedSlots) {
        const pk = keysMap[slot.id];
        if (!pk) {
          return NextResponse.json({ error: `Missing key for slot: "${slot.slot_label}" (${slot.full_name || 'Unassigned'})` }, { status: 400 });
        }
        if (!slot.public_key) {
          return NextResponse.json({ error: `Signatory "${slot.full_name}" in slot "${slot.slot_label}" has no key pair configured.` }, { status: 403 });
        }
        try {
          const valid = verifyKey(pk, slot.public_key, `${id}:${current_status}:${slot.id}`);
          if (!valid) throw new Error('invalid');
        } catch {
          return NextResponse.json({ error: `Invalid key for "${slot.slot_label}" — ${slot.full_name}. Signature verification failed.` }, { status: 401 });
        }
      }

      // Store signatory identities in update fields for ledger
      updateFields.dept_head_signature = assignedSlots[0]?.full_name || '';
      updateFields.cfo_signature = assignedSlots[1]?.full_name || '';
      updateFields.agency_head_signature = assignedSlots[2]?.full_name || '';

    } else if (signatoryRow?.executive_id) {
      // ── Single-signatory steps ───────────────────────────────────────
      if (!signatoryRow.public_key) {
        return NextResponse.json({
          error: `Assigned signatory "${signatoryRow.full_name}" has no key pair configured. Generate keys from Settings → Executives first.`
        }, { status: 403 });
      }
      if (!signatory_key) {
        return NextResponse.json({ error: 'signatory_key is required for this step.' }, { status: 400 });
      }
      try {
        const valid = verifyKey(signatory_key, signatoryRow.public_key, `${id}:${current_status}`);
        if (!valid) throw new Error('invalid');
      } catch {
        return NextResponse.json({ error: `Cryptographic verification failed for "${signatoryRow.full_name}". Please check your private key.` }, { status: 401 });
      }
    } else {
      console.warn(`[Pipeline] Step ${current_status} has no assigned signatory — advancing without key verification.`);
    }

    // ── Build dynamic UPDATE ─────────────────────────────────────────
    const entries = Object.entries(updateFields);
    let query = `UPDATE funds_releases SET status = $1`;
    const queryParams: any[] = [next_status];

    for (const [key, value] of entries) {
      query += `, ${key} = $${queryParams.length + 1}`;
      queryParams.push(value);
    }
    query += ` WHERE id = $${queryParams.length + 1}`;
    queryParams.push(id);

    await db.query(query, queryParams);

    // ── Ledger record ────────────────────────────────────────────────
    await LedgerService.addRecord({
      action_type: `PHASE_ADVANCED_${next_status}`,
      actor_id: signatoryRow?.executive_id || 'SYSTEM_ADMIN',
      payload: {
        fund_id: id,
        from_status: current_status,
        to_status: next_status,
        signatory: signatoryRow?.full_name || 'UNASSIGNED',
        ...updateFields
      }
    });

    return NextResponse.json({ success: true, message: `Fund advanced to ${next_status}` });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
