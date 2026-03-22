import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import bcrypt from 'bcryptjs';
import { LedgerService } from '@/lib/ledgerService';
import { apiError } from '@/lib/apiError';

export async function POST(req: Request) {
  try {
    const { id, currentPassword, newPassword } = await req.json();

    if (!id || !currentPassword || !newPassword) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }
    // Enforce password complexity
    const strongPassword = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]).{8,}$/;
    if (!strongPassword.test(newPassword)) {
      return NextResponse.json({
        error: 'Password must be at least 8 characters and contain uppercase, lowercase, a number, and a special character.'
      }, { status: 400 });
    }

    const user = (await db.query(`SELECT * FROM users WHERE id = $1`, [id])).rows[0] as any;
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const isValid = bcrypt.compareSync(currentPassword, user.password_hash);
    if (!isValid) {
      return NextResponse.json({ error: 'Current password is incorrect' }, { status: 401 });
    }

    const newHash = bcrypt.hashSync(newPassword, 10);

    await db.query(`
      UPDATE users SET password_hash = $1, requires_password_change = 0 WHERE id = $2
    `, [newHash, id]);

    await LedgerService.addRecord({
            action_type: 'UPDATE_PASSWORD',
            actor_id: id,
            payload: { system_event: 'User updated their password' }
          });

    return NextResponse.json({ success: true });
  } catch (error) {
    return apiError(error, 'reset-password');
  }
}
