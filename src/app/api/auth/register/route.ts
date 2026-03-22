import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import bcrypt from 'bcryptjs';
import { LedgerService } from '@/lib/ledgerService';
import { apiError } from '@/lib/apiError';
import crypto from 'crypto';

export async function POST(req: Request) {
  try {
    const { email, password, company_name, registration_number, vendor_type } = await req.json();

    if (!email || !password || !company_name || !registration_number) {
      return NextResponse.json({ error: 'All fields are required.' }, { status: 400 });
    }
    if (password.length < 8) {
      return NextResponse.json({ error: 'Password must be at least 8 characters.' }, { status: 400 });
    }
    // Enforce complexity: uppercase, lowercase, number, special character
    const strongPassword = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]).{8,}$/;
    if (!strongPassword.test(password)) {
      return NextResponse.json({
        error: 'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character (!@#$%^&* etc.)'
      }, { status: 400 });
    }

    // Check for duplicate email
    const existing = (await db.query('SELECT id FROM users WHERE email = $1', [email])).rows[0];
    if (existing) {
      return NextResponse.json({ error: 'An account with this email already exists.' }, { status: 409 });
    }

    const passwordHash = bcrypt.hashSync(password, 10);
    const userId = `user-vendor-${crypto.randomBytes(8).toString('hex')}`;
    const vendorId = `vendor-${crypto.randomBytes(8).toString('hex')}`;

    // Create the user account
    await db.query(
      `INSERT INTO users (id, name, role, email, password_hash, requires_password_change)
       VALUES ($1, $2, 'VENDOR', $3, $4, 0)`,
      [userId, company_name, email, passwordHash]
    );

    // Create the vendor record (unapproved)
    await db.query(
      `INSERT INTO vendors (id, user_id, company_name, registration_number, vendor_type, is_approved)
       VALUES ($1, $2, $3, $4, $5, false)`,
      [vendorId, userId, company_name, registration_number, vendor_type || 'Supplier']
    );

    await LedgerService.addRecord({
      action_type: 'VENDOR_SELF_REGISTERED',
      actor_id: userId,
      payload: { vendor_id: vendorId, company_name, registration_number, vendor_type, email }
    });

    return NextResponse.json({ success: true, message: 'Registration submitted. Await admin approval.' });
  } catch (error) {
    return apiError(error, 'register');
  }
}
