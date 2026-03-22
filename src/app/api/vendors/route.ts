import { NextResponse } from 'next/server';
import { VendorRepository } from '@/repositories/VendorRepository';
import { LedgerService } from '@/lib/ledgerService';
import { UserRepository } from '@/repositories/UserRepository';

export async function POST(req: Request) {
  try {
    const { user_id, company_name, registration_number, vendor_type, actor_id } = await req.json();

    if (!company_name || !registration_number) {
      return NextResponse.json({ error: 'Missing company details' }, { status: 400 });
    }

    // Generate mapping user account to satisfy generic User <-> Vendor DB foreign key requirement
    const emailSlug = company_name.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
    const uniqueHash = Date.now().toString(36);
    const userEmail = `${emailSlug}_${uniqueHash}@vendor.example.com`;
    const userAccount = await UserRepository.create(company_name, 'VENDOR', userEmail, null);
    const resolvedUserId = user_id && !user_id.includes('SYSTEM_GENERATED_') ? user_id : userAccount.id;

    const vendor = await VendorRepository.create(resolvedUserId, company_name, registration_number, vendor_type);

    // Track on ledger
    await LedgerService.addRecord({
            action_type: 'REGISTER_VENDOR',
            actor_id: actor_id && actor_id !== 'LGU_ADMIN_STUB' ? actor_id : 'SYSTEM',
            payload: { vendor_id: vendor.id, company_name, registration_number, vendor_type }
          });

    return NextResponse.json({ success: true, vendor });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function GET() {
  try {
    const vendors = await VendorRepository.findAll();
    return NextResponse.json({ vendors });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const { id, company_name, registration_number, vendor_type, is_approved, actor_id } = await req.json();

    if (!id || (!company_name && !registration_number && !vendor_type && is_approved === undefined)) {
      return NextResponse.json({ error: 'Missing vendor edit details' }, { status: 400 });
    }

    let privateKey = undefined;

    if (is_approved === true) {
      privateKey = await VendorRepository.approve(id);
    } else {
      await VendorRepository.update(id, { company_name, registration_number, vendor_type });
    }

    await LedgerService.addRecord({
            action_type: is_approved ? 'APPROVE_VENDOR' : 'UPDATE_VENDOR',
            actor_id: actor_id || 'SYSTEM',
            payload: is_approved
              ? { vendor_id: id, is_approved: true }
              : { vendor_id: id, company_name, registration_number, vendor_type }
          });

    return NextResponse.json({ success: true, message: 'Vendor updated', privateKey });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { id, actor_id } = await req.json();

    if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });

    await VendorRepository.delete(id);

    await LedgerService.addRecord({
            action_type: 'DELETE_VENDOR',
            actor_id: actor_id || 'SYSTEM',
            payload: { vendor_id: id }
          });

    return NextResponse.json({ success: true, message: 'Vendor deleted.' });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
