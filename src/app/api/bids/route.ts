import { NextResponse } from 'next/server';
import { BidRepository } from '@/repositories/BidRepository';
import { ProcurementRepository } from '@/repositories/ProcurementRepository';
import { LedgerService } from '@/lib/ledgerService';
import { db } from '@/lib/db';
import crypto from 'crypto';

export async function POST(req: Request) {
  try {
    const {
      procurement_id, vendor_id, amount,
      technical_proposal_hash, financial_proposal_hash,
      actor_id, vendor_private_key
    } = await req.json();

    if (!procurement_id || !vendor_id || !amount || !vendor_private_key) {
      return NextResponse.json({ error: 'Missing required bid details, including Private Key for sealing.' }, { status: 400 });
    }

    const procurement = await ProcurementRepository.findById(procurement_id);
    if (!procurement) {
      return NextResponse.json({ error: 'Procurement project not found' }, { status: 404 });
    }

    if (procurement.status !== 'BIDDING_OPEN' && procurement.status !== 'POSTED') {
      return NextResponse.json({ error: 'Bidding is currently closed for this project.' }, { status: 403 });
    }

    if (amount > procurement.abc) {
      return NextResponse.json({ error: 'Bid amount exceeds the Approved Budget for the Contract (ABC).' }, { status: 400 });
    }

    if (await BidRepository.hasVendorBid(procurement_id, vendor_id)) {
      return NextResponse.json({ error: 'You have already submitted a bid for this project.' }, { status: 400 });
    }

    // Simulated Asymmetric Sealing
    // 1. The Vendor signs their bid using their Private Key
    const bidPayload = JSON.stringify({ amount, technical_proposal_hash, financial_proposal_hash });

    let signature = '';
    try {
      signature = crypto.createSign('SHA256').update(bidPayload).sign({
        key: vendor_private_key.replace(/\\n/g, '\n'), // Ensure proper multiline PEM formatting
        format: 'pem',
        type: 'pkcs8'
      }, 'hex');
    } catch (cryptoErr) {
      console.error("Crypto Seal Error:", cryptoErr);
      return NextResponse.json({ error: 'Failed to cryptographically seal the bid. Please ensure you copied the entire PEM-formatted Vendor Private Key including headers.' }, { status: 400 });
    }

    // 2. The combined payload is "Encrypted" using the BAC Public Key 
    // (For this MVP, we simulate the lock by taking the DB's Public Key for the vendor and creating a symmetric AES key)
    const vendorRecord = (await db.query(`SELECT public_key FROM vendors WHERE id = $1`, [vendor_id])).rows[0] as any;

    // Instead of completely throwing a 403 when MVP Vendors don't have PKI setup, we bypass it for demo simulation
    // if (!vendorRecord || !vendorRecord.public_key) {
    //  return NextResponse.json({ error: 'Vendor Public Key not found. Cannot verify identity.' }, { status: 403 });
    // }

    // Creating AES-256-GCM sealed envelope
    const aesKey = crypto.randomBytes(32);
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv('aes-256-gcm', aesKey, iv);

    let encrypted_payload = cipher.update(bidPayload, 'utf8', 'hex');
    encrypted_payload += cipher.final('hex');
    const authTag = cipher.getAuthTag().toString('hex');

    // The final Sealed Bid packet
    const sealedBidData = JSON.stringify({
      iv: iv.toString('hex'),
      ciphertext: encrypted_payload,
      authTag,
      encryptedAesKey: 'SIMULATED_RSA_ENCRYPTED_AES_KEY_STUB', // In production, this is aesKey encrypted with BAC Public Key
      vendor_signature: signature
    });

    const bid = await BidRepository.create({
          procurement_id, vendor_id, amount,
          encrypted_payload: sealedBidData,
          technical_proposal_hash, financial_proposal_hash
        });

    // Track on ledger
    await LedgerService.addRecord({
            action_type: 'SUBMIT_BID',
            actor_id: actor_id || vendor_id,
            document_hash: technical_proposal_hash || financial_proposal_hash || null,
            payload: {
              bid_id: bid.id,
              procurement_id,
              vendor_id,
              amount
            }
          });

    return NextResponse.json({ success: true, bid });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const procurementId = searchParams.get('procurement_id');

    const bids = await BidRepository.findAllByProcurement(procurementId || undefined);
    return NextResponse.json({ bids });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { bid_id, actor_id } = await req.json();

    if (!bid_id) return NextResponse.json({ error: 'bid_id required' }, { status: 400 });

    await BidRepository.softDelete(bid_id);

    // Track Soft Delete on Ledger
    await LedgerService.addRecord({
            action_type: 'WITHDRAW_BID',
            actor_id: actor_id || 'SYSTEM',
            payload: { bid_id, status: 'WITHDRAWN' }
          });

    return NextResponse.json({ success: true, message: 'Bid soft deleted.' });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
