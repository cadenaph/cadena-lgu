import { Pool } from 'pg';
import bcrypt from 'bcryptjs';

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://egovadmin:cadenaLGUAdmin123@localhost:5432/egovchain'
});

export const db = {
  query: (text: string, params?: any[]) => pool.query(text, params),
};

export async function initDb() {
  console.log('Initializing LGU Ledger Database (PostgreSQL)...');
  const client = await pool.connect();
  try {
    // 1. Users & Roles
    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        role TEXT NOT NULL CHECK(role IN ('ADMIN', 'NATIONAL_ADMIN', 'LOCAL_EXECUTIVE', 'LGU_ADMIN', 'VENDOR', 'AUDITOR', 'PUBLIC')),
        email TEXT UNIQUE,
        mobile TEXT UNIQUE,
        password_hash TEXT NOT NULL,
        requires_password_change INTEGER DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Seed / Reset Default Admin Account
    const adminHash = bcrypt.hashSync('cadenaLGUAdmin123!', 10);
    await client.query(`
      INSERT INTO users (id, name, role, email, password_hash, requires_password_change)
      VALUES ($1, $2, $3, $4, $5, $6)
      ON CONFLICT (id) DO UPDATE
        SET email = EXCLUDED.email,
            password_hash = EXCLUDED.password_hash,
            requires_password_change = EXCLUDED.requires_password_change
    `, ['user-admin-seed', 'System Administrator', 'ADMIN', 'admin@cadenalguchain.local', adminHash, 0]);
    console.log('Admin account synced.');

    // 2. Local Government Units (LGUs)
    await client.query(`
      CREATE TABLE IF NOT EXISTS lgus (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        region TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    const lguName = process.env.NEXT_PUBLIC_LGU_NAME || 'City of Example';
    const lguRegion = process.env.NEXT_PUBLIC_LGU_REGION || 'Region 1';
    await client.query(`
      INSERT INTO lgus (id, name, region) 
      VALUES ('lgu-default', $1, $2)
      ON CONFLICT(id) DO NOTHING
    `, [lguName, lguRegion]);

    // 2b. Executive Positions
    await client.query(`
      CREATE TABLE IF NOT EXISTS positions (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL UNIQUE,
        description TEXT,
        sort_order INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    const posCount = await client.query(`SELECT count(*) as count FROM positions`);
    if (parseInt(posCount.rows[0].count) === 0) {
      const seeds = [
        ['pos-mayor', 'Mayor', 'Chief Executive of the LGU', 1],
        ['pos-vice-mayor', 'Vice-Mayor', 'Second in command of the LGU', 2],
        ['pos-bac-chair', 'BAC Chairman', 'Bids and Awards Committee Chair', 3],
        ['pos-bac-vice', 'BAC Vice-Chairman', 'Bids and Awards Committee Vice-Chair', 4],
        ['pos-councilor', 'Councilor', 'Legislative Council Member', 5],
        ['pos-treasurer', 'Municipal Treasurer', 'Finance and Treasury Officer', 6],
        ['pos-engineer', 'Municipal Engineer', 'Infrastructure and Engineering Officer', 7],
        ['pos-accountant', 'Municipal Accountant', 'Government Accounting Officer', 8],
      ];
      for (const s of seeds) {
        await client.query(`INSERT INTO positions (id, title, description, sort_order) VALUES ($1, $2, $3, $4)`, s);
      }
      console.log('Seeded default positions');
    }

    // 2b-2. Committees
    await client.query(`
      CREATE TABLE IF NOT EXISTS committees (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL UNIQUE,
        description TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 2c. Executives
    await client.query(`
      CREATE TABLE IF NOT EXISTS executives (
        id TEXT PRIMARY KEY,
        lgu_id TEXT NOT NULL REFERENCES lgus(id),
        position_id TEXT NOT NULL REFERENCES positions(id),
        committee_id TEXT REFERENCES committees(id),
        full_name TEXT NOT NULL,
        email TEXT,
        phone TEXT,
        public_key TEXT,
        is_active INTEGER DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 3. Departments
    await client.query(`
      CREATE TABLE IF NOT EXISTS departments (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        jurisdiction TEXT NOT NULL CHECK(jurisdiction IN ('NATIONAL', 'LOCAL')),
        lgu_id TEXT REFERENCES lgus(id),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 4. Budget Allocations
    await client.query(`
      CREATE TABLE IF NOT EXISTS budgets (
        id TEXT PRIMARY KEY,
        department_id TEXT NOT NULL REFERENCES departments(id),
        fiscal_year INTEGER NOT NULL,
        total_amount REAL NOT NULL,
        utilized_amount REAL DEFAULT 0,
        votes_required INTEGER DEFAULT 3,
        status TEXT DEFAULT 'PROPOSED' CHECK(status IN ('PROPOSED', 'APPROVED', 'MODIFIED')),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 4b. Budget Attachments
    await client.query(`
      CREATE TABLE IF NOT EXISTS budget_attachments (
        id TEXT PRIMARY KEY,
        budget_id TEXT NOT NULL REFERENCES budgets(id),
        file_name TEXT NOT NULL,
        file_hash TEXT NOT NULL,
        file_path TEXT,
        file_size INTEGER NOT NULL,
        mime_type TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 5. Procurements
    await client.query(`
      CREATE TABLE IF NOT EXISTS procurements (
        id TEXT PRIMARY KEY,
        department_id TEXT NOT NULL REFERENCES departments(id),
        title TEXT NOT NULL,
        description TEXT,
        abc REAL NOT NULL,
        funding_source TEXT NOT NULL,
        status TEXT DEFAULT 'PLANNING' CHECK(status IN (
          'PLANNING', 'POSTED', 'PRE_BID_CONFERENCE', 'BIDDING_OPEN', 'BIDDING_CLOSED',
          'EVALUATION', 'POST_QUALIFICATION', 'AWARDED', 'NTP_ISSUED', 'COMPLETED',
          'FAILED', 'REJECTED', 'DELETED'
        )),
        app_document_hash TEXT,
        tor_document_hash TEXT,
        timeline_start TIMESTAMP,
        timeline_end TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Implicitly upgrade existing schema constraints to support Failures
    try {
      await client.query(`ALTER TABLE procurements DROP CONSTRAINT procurements_status_check;`);
      await client.query(`
        ALTER TABLE procurements ADD CONSTRAINT procurements_status_check 
        CHECK (status IN (
          'PLANNING', 'POSTED', 'PRE_BID_CONFERENCE', 'BIDDING_OPEN', 'BIDDING_CLOSED',
          'EVALUATION', 'POST_QUALIFICATION', 'AWARDED', 'NTP_ISSUED', 'COMPLETED',
          'FAILED', 'REJECTED', 'DELETED'
        ));
      `);
    } catch (e) {
      console.log('Constraint already migrated or not found.');
    }

    // 5b. Procurement Versions
    await client.query(`
      CREATE TABLE IF NOT EXISTS procurement_versions (
        id TEXT PRIMARY KEY,
        procurement_id TEXT NOT NULL REFERENCES procurements(id),
        edited_by TEXT NOT NULL,
        title TEXT NOT NULL,
        description TEXT,
        timeline_start TIMESTAMP,
        timeline_end TIMESTAMP,
        document_hash TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 5c. Pre-Bid QA
    await client.query(`
      CREATE TABLE IF NOT EXISTS procurement_qa (
        id TEXT PRIMARY KEY,
        procurement_id TEXT NOT NULL REFERENCES procurements(id),
        vendor_id TEXT NOT NULL,
        question_payload TEXT NOT NULL, 
        question_hash TEXT NOT NULL,
        answer_payload TEXT,
        answer_hash TEXT,
        answered_by TEXT,
        answered_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 5a. Purchase Requests
    await client.query(`
      CREATE TABLE IF NOT EXISTS purchase_requests (
        id TEXT PRIMARY KEY,
        department_id TEXT NOT NULL REFERENCES departments(id),
        title TEXT NOT NULL,
        purpose TEXT NOT NULL,
        amount REAL NOT NULL DEFAULT 0,
        status TEXT DEFAULT 'PENDING_BUDGET' CHECK(status IN ('PENDING_BUDGET', 'BUDGET_CERTIFIED', 'BAC_APPROVED', 'APP_INCLUDED', 'REJECTED')),
        budget_certified_by TEXT,
        bac_approved_by TEXT,
        app_inclusion_signed_by TEXT,
        document_hash TEXT,
        file_path TEXT,
        file_name TEXT,
        procurement_id TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 6. Vendors
    await client.query(`
      CREATE TABLE IF NOT EXISTS vendors (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id),
        company_name TEXT NOT NULL,
        registration_number TEXT NOT NULL,
        vendor_type TEXT DEFAULT 'Supplier' CHECK(vendor_type IN ('Supplier', 'Contractor', 'Consultant')),
        did TEXT UNIQUE,
        public_key TEXT,
        is_approved BOOLEAN DEFAULT false,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 6a. Vendor Credentials
    await client.query(`
      CREATE TABLE IF NOT EXISTS vendor_credentials (
        id TEXT PRIMARY KEY,
        vendor_id TEXT NOT NULL REFERENCES vendors(id),
        credential_type TEXT NOT NULL CHECK(credential_type IN ('SEC_DTI', 'TAX_CLEARANCE', 'BUSINESS_PERMIT', 'OMNIBUS_SWORN_STATEMENT')),
        document_hash TEXT NOT NULL,
        issued_by TEXT, 
        expires_at TIMESTAMP,
        is_verified BOOLEAN DEFAULT false,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 7. Bids
    await client.query(`
      CREATE TABLE IF NOT EXISTS bids (
        id TEXT PRIMARY KEY,
        procurement_id TEXT NOT NULL REFERENCES procurements(id),
        vendor_id TEXT NOT NULL REFERENCES vendors(id),
        amount REAL NOT NULL,
        encrypted_payload TEXT NOT NULL DEFAULT '{}',
        technical_proposal_hash TEXT,
        financial_proposal_hash TEXT,
        technical_score REAL,
        financial_score REAL,
        is_winning_bid BOOLEAN DEFAULT false,
        is_deleted BOOLEAN DEFAULT false,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 7b. Contracts
    await client.query(`
      CREATE TABLE IF NOT EXISTS contracts (
        id TEXT PRIMARY KEY,
        procurement_id TEXT NOT NULL REFERENCES procurements(id),
        vendor_id TEXT NOT NULL REFERENCES vendors(id),
        contract_hash TEXT NOT NULL,
        mayor_signature TEXT,
        vendor_signature TEXT,
        performance_bond REAL NOT NULL,
        bond_hash TEXT NOT NULL,
        status TEXT DEFAULT 'AWAITING_SIGNATURE' CHECK(status IN ('AWAITING_SIGNATURE', 'SIGNED')),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 8. Funds Releases
    await client.query(`
      CREATE TABLE IF NOT EXISTS funds_releases (
        id TEXT PRIMARY KEY,
        procurement_id TEXT NOT NULL REFERENCES procurements(id),
        vendor_id TEXT,
        requested_amount REAL NOT NULL,
        tranche_number INTEGER DEFAULT 1,
        tranche_type TEXT DEFAULT 'MOBILIZATION',
        completion_percentage REAL,
        bank_account TEXT,
        invoice_number TEXT,
        remarks TEXT,
        document_url TEXT,
        inspection_findings TEXT,
        inspector_signature TEXT,
        retention_amount REAL,
        tax_deduction REAL,
        net_release_amount REAL,
        accounting_voucher_id TEXT,
        dept_head_signature TEXT,
        cfo_signature TEXT,
        agency_head_signature TEXT,
        treasury_tx_id TEXT,
        bank_reference TEXT,
        status TEXT DEFAULT 'PENDING_BAC',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 9. Budget Votes
    await client.query(`
      CREATE TABLE IF NOT EXISTS budget_votes (
        id TEXT PRIMARY KEY,
        budget_id TEXT NOT NULL REFERENCES budgets(id),
        actor_id TEXT NOT NULL,
        vote TEXT NOT NULL CHECK(vote IN ('APPROVE', 'REJECT')),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(budget_id, actor_id)
      );
    `);

    // 10. Blocks
    await client.query(`
      CREATE TABLE IF NOT EXISTS blocks (
        id SERIAL PRIMARY KEY,
        timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        action_type TEXT NOT NULL,
        actor_id TEXT NOT NULL,
        payload TEXT NOT NULL,
        document_hash TEXT,
        digital_signature TEXT,
        on_chain_tx_hash TEXT,
        previous_hash TEXT NOT NULL,
        hash TEXT NOT NULL UNIQUE
      );
    `);

    // 11. Pipeline Signatories — one row per disbursement step
    await client.query(`
      CREATE TABLE IF NOT EXISTS pipeline_signatories (
        step_key     TEXT PRIMARY KEY,
        label        TEXT NOT NULL,
        executive_id TEXT REFERENCES executives(id) ON DELETE SET NULL,
        assigned_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
    const PIPELINE_STEPS_SEED = [
      ['PENDING_BAC',        'BAC Sec Review'],
      ['PENDING_INSPECTION', 'Inspection'],
      ['PENDING_BUDGET',     'Budget / Retention'],
      ['PENDING_ACCOUNTING', 'Accounting'],
      ['PENDING_APPROVAL',   'Multi-Sig Treasury Dispatch'],
      ['PENDING_TREASURY',   'Treasury Release'],
    ];
    for (const [key, label] of PIPELINE_STEPS_SEED) {
      await client.query(
        `INSERT INTO pipeline_signatories (step_key, label) VALUES ($1, $2) ON CONFLICT (step_key) DO NOTHING`,
        [key, label]
      );
    }

    // 12. Multi-Sig Slots — configurable approvers for Treasury Dispatch
    await client.query(`
      CREATE TABLE IF NOT EXISTS pipeline_multisig_slots (
        id           TEXT PRIMARY KEY,
        slot_label   TEXT NOT NULL,
        executive_id TEXT REFERENCES executives(id) ON DELETE SET NULL,
        sort_order   INTEGER DEFAULT 0
      );
    `);
    const MULTISIG_DEFAULTS = [
      ['multisig-slot-1', 'Department Head', 1],
      ['multisig-slot-2', 'Chief Finance Officer', 2],
      ['multisig-slot-3', 'Agency Head', 3],
    ];
    for (const [id, label, order] of MULTISIG_DEFAULTS) {
      await client.query(
        `INSERT INTO pipeline_multisig_slots (id, slot_label, sort_order) VALUES ($1, $2, $3) ON CONFLICT (id) DO NOTHING`,
        [id, label, order]
      );
    }
    console.log('Pipeline signatory configuration tables ready.');

    const genesisCheck = await client.query(`SELECT count(*) as count FROM blocks`);
    if (parseInt(genesisCheck.rows[0].count) === 0) {
      await client.query(`
        INSERT INTO blocks (action_type, actor_id, payload, previous_hash, hash) 
        VALUES ($1, $2, $3, $4, $5)
      `, ['GENESIS', 'SYSTEM', '{}', '0', '0000000000000000000GENESISBLOCKHASH0000000000000000000000000000']);
      console.log('Created Genesis Block');
    }

    console.log('Database Initialization Complete.');
  } catch (err) {
    console.error('Failed to initialize database:', err);
  } finally {
    client.release();
  }
}

initDb().catch(console.error);
