import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import bcrypt from 'bcryptjs';

const COOKIE_NAME = 'egovchain_session';
const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict' as const,
  path: '/',
  maxAge: 60 * 60 * 8, // 8 hours
};

function makeSessionCookie(id: string, role: string) {
  const payload = Buffer.from(JSON.stringify({ id, role })).toString('base64');
  return payload;
}

export async function POST(req: Request) {
  try {
    const { identifier, password } = await req.json();

    if (!identifier || !password) {
      return NextResponse.json({ error: 'Identifier and password are required' }, { status: 400 });
    }

    // Identifier can be email or mobile
    const user = (await db.query(`SELECT * FROM users WHERE email = $1 OR mobile = $2`, [identifier, identifier])).rows[0] as any;

    if (!user) {
      return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
    }

    const isValid = bcrypt.compareSync(password, user.password_hash);
    
    if (!isValid) {
      return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
    }

    // If vendor, check approval status before granting access
    if (user.role === 'VENDOR') {
      const vendor = (await db.query(
        `SELECT id, is_approved FROM vendors WHERE user_id = $1 LIMIT 1`,
        [user.id]
      )).rows[0] as any;

      if (!vendor || !vendor.is_approved) {
        return NextResponse.json({
          error: 'Your account is pending admin approval. You will be notified once access is granted.'
        }, { status: 403 });
      }

      const res = NextResponse.json({
        success: true,
        user: {
          id: user.id,
          name: user.name,
          role: user.role,
          vendor_id: vendor.id,
          requires_password_change: user.requires_password_change === 1
        }
      });
      res.cookies.set(COOKIE_NAME, makeSessionCookie(user.id, user.role), COOKIE_OPTIONS);
      return res;
    }

    const res = NextResponse.json({
      success: true,
      user: {
        id: user.id,
        name: user.name,
        role: user.role,
        requires_password_change: user.requires_password_change === 1
      }
    });
    res.cookies.set(COOKIE_NAME, makeSessionCookie(user.id, user.role), COOKIE_OPTIONS);
    return res;

  } catch (error: any) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

