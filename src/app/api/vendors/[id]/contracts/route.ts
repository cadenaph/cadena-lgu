import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { apiError } from '@/lib/apiError';

export const dynamic = 'force-dynamic';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: vendorId } = await params;

    // ── IDOR protection: vendors can only view their own contracts ────────────
    const cookieHeader = req.headers.get('cookie') || '';
    const sessionMatch = cookieHeader.match(/egovchain_session=([^;]+)/);
    if (sessionMatch?.[1]) {
      try {
        const sessionUser = JSON.parse(Buffer.from(sessionMatch[1], 'base64').toString('utf8'));
        if (sessionUser.role === 'VENDOR' && sessionUser.vendor_id !== vendorId) {
          return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }
      } catch { /* invalid cookie — middleware would already have blocked */ }
    }

    // Find all 'NTP_ISSUED' or 'AWARDED' procurements where this vendor has the winning bid
    const contracts = (await db.query(`
      SELECT p.*, b.id as winning_bid_id, b.amount as winning_amount
      FROM procurements p
      JOIN bids b ON p.id = b.procurement_id
      WHERE b.vendor_id = $1 AND b.is_winning_bid = true AND p.status IN ('AWARDED', 'NTP_ISSUED')
      ORDER BY p.created_at DESC
    `, [vendorId])).rows;

    const funds = (await db.query(`
      SELECT id, procurement_id, requested_amount, tranche_type, status, tranche_number,
             retention_amount, tax_deduction, net_release_amount, created_at,
             (SELECT timestamp FROM blocks WHERE payload LIKE '%"fund_id":"' || funds_releases.id || '"%' AND action_type = 'PHASE_ADVANCED_RELEASED' ORDER BY timestamp DESC LIMIT 1) as released_at
      FROM funds_releases 
      WHERE vendor_id = $1
    `, [vendorId])).rows;

    return NextResponse.json(
      { contracts, funds },
      {
        status: 200,
        headers: {
          'Cache-Control': 'no-store, max-age=0, must-revalidate',
          'Pragma': 'no-cache',
        },
      }
    );
  } catch (error) {
    return apiError(error, 'vendor-contracts');
  }
}

