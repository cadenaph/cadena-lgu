# CadenaLGU


> ⚠️ **Proof of Concept** — This is a demonstration project illustrating how proper, transparent, and accountable public budgeting and procurement should work in Local Government Units. It is not yet intended for production use.

A localized government procurement and fund release platform designed to bring transparency and cryptographic integrity to Local Government Units (LGUs).

The system provides fully digital workflows for:
- **Procurement Planning** with multi-signature budget approval
- **Public Bidding** with cryptographic vendor submissions
- **Contract Execution** and performance bond management
- **Phased Fund Releases** across an 8-step disbursement pipeline with signatory key verification
- **Contractor Portal** for vendors to self-register, track active contracts, and request payment tranches
- **Public Transparency Portal** (accessible without login) showing all budget and procurement data
- **Immutable Ledger** with optional Cosmos SDK blockchain anchoring

All critical actions are recorded in an immutable PostgreSQL-backed ledger. Ledger block hashes can be optionally anchored to a public Cosmos SDK blockchain via IBC for irrefutable state-history verification.

---

## 📋 Table of Contents

1. [Prerequisites](#prerequisites)
2. [Installation](#installation)
3. [PostgreSQL Database Setup](#postgresql-database-setup)
4. [Environment Configuration](#environment-configuration)
5. [Running the Application](#running-the-application)
6. [Initial System Setup](#initial-system-setup)
7. [User Access & Roles](#user-access--roles)
8. [Production Deployment](#production-deployment)
9. [Blockchain Integration (Optional)](#blockchain-integration-cosmos-sdk)
10. [Architecture Notes](#architecture-notes)

---

## Prerequisites

| Requirement | Version |
|---|---|
| Node.js | v20.x or v22.x |
| npm | v10+ |
| PostgreSQL | v14+ |
| Git | Any recent version |

---

## Installation

```bash
# 1. Clone the repository
git clone <your-repo-url>
cd cadenachain-lgu

# 2. Install dependencies
npm install
```

---

## PostgreSQL Database Setup

The application requires a running PostgreSQL instance. Create the database and a dedicated user before starting:

```sql
-- Connect to PostgreSQL as a superuser (e.g. postgres)
psql -U postgres

-- Create the application database
CREATE DATABASE cadenachainlgu;

-- Create a dedicated user with a strong password
CREATE USER cadenalgu_user WITH ENCRYPTED PASSWORD 'your_strong_password_here';

-- Grant privileges
GRANT ALL PRIVILEGES ON DATABASE cadenachainlgu TO cadenalgu_user;

-- Exit
\q
```

> **Note:** The application automatically creates all required tables and seeds initial data on first boot. You do **not** need to run any manual SQL migrations.

---

## Environment Configuration

Copy the example template and fill in your values:

```bash
cp .env.example .env.local
```

Edit `.env.local` with your actual values:

```env
# ── LGU Identity ─────────────────────────────────────────────────────────────
NEXT_PUBLIC_LGU_NAME="Municipality of Example"
NEXT_PUBLIC_LGU_REGION="Region IV-A"

# ── Database ──────────────────────────────────────────────────────────────────
# Format: postgresql://USER:PASSWORD@HOST:PORT/DATABASE
DATABASE_URL="postgresql://cadenalgu_user:your_strong_password_here@localhost:5432/cadenachainlgu"

# ── Blockchain Anchoring (optional — leave false for local dev) ───────────────
BLOCKCHAIN_ENABLED=false
BLOCKCHAIN_RPC_URL=https://rpc.yourchain.example.com:26657
BLOCKCHAIN_CHAIN_ID=yourchain-1
BLOCKCHAIN_WALLET_MNEMONIC=word1 word2 ... word24
BLOCKCHAIN_DENOM=utoken
BLOCKCHAIN_ADDRESS_PREFIX=cosmos
BLOCKCHAIN_GAS_PRICE=0.025
BLOCKCHAIN_ANCHOR_ADDRESS=cosmos1youranchoraddresshere
```

---

## Running the Application

### Development

```bash
npm run dev
```

The app will be available at [http://localhost:3000](http://localhost:3000).

On first start, the system will:
1. Connect to PostgreSQL using `DATABASE_URL`
2. Create all database tables automatically
3. Seed the default admin account and system data
4. Log `Database Initialization Complete.` to the console

### Production Build

```bash
npm run build
npm start
```

---

## Initial System Setup

### Step 1 — First Login

The system seeds a default administrator account on first boot:

| Field | Value |
|---|---|
| Email | `admin@cadenalguchain.local` |
| Password | `cadenaLGUAdmin123!` |

> ⚠️ **Change this password immediately after your first login** via **Settings → Change Password**.

### Step 2 — Configure LGU Details

Go to **Settings → LGU Information** and set:
- LGU / Municipality name
- Region

### Step 3 — Create Committees & Positions

Go to **Settings → Committees** to set up the Bids & Awards Committee (BAC) and other oversight bodies.

### Step 4 — Register Local Executives

Go to **Settings → Local Executives** and register each authorized signing official. After creation, click **Generate Keys** for each executive to create their RSA key pair. The system displays the private key **once** — the executive must save it securely (this is their signing credential for pipeline approvals and budget votes).

### Step 5 — Assign Disbursement Signatories

Go to **Settings → Disbursement Signatories** and assign an executive to each of the 8 pipeline steps:

| Step | Stage |
|---|---|
| 1 | BAC Secretariat Review |
| 2 | Inspection (Engineer sign-off) |
| 3 | Budget / Retention Review |
| 4 | Accounting (DV Number + W-Tax) |
| 5–7 | Multi-Signature Treasury Dispatch (up to 3 slots) |
| 8 | Treasury Release (Transaction ID + Bank Ref) |

Each slot can have its label customized.

### Step 6 — Register Vendors

Vendors can **self-register** from the login page by clicking **Register as Contractor / Vendor**. They fill in their company details and credentials. They will not have portal access until an admin approves them:

1. Go to **Vendors** in the admin panel
2. Pending self-registered vendors appear with an ⏱ amber badge
3. Click **Approve** on each vendor — this generates their RSA key pair and DID
4. The private key is shown **once** at approval — provide it to the vendor securely

---

## User Access & Roles

| Role | Access |
|---|---|
| **Admin** (`ADMIN`) | Full access to all modules |
| **Vendor** (`VENDOR`) | Contractor Portal, Public Transparency, and Settings (Change Password only) |
| **Unauthenticated** | Public Transparency Portal (`/` or `/public`) only |

### Vendor Login Flow

1. Vendor registers at `/login` → **Register as Contractor / Vendor**
2. Admin approves from the Vendors admin panel
3. Vendor logs in with their email/password
4. They are taken to the Contractor Portal showing only their active awarded contracts

---

## Production Deployment

### Option A — Direct Node.js (with PM2)

```bash
# Install PM2 globally
npm install -g pm2

# Build the application
npm run build

# Start with PM2
pm2 start npm --name "cadena-lgu" -- start

# Enable auto-restart on server reboot
pm2 startup
pm2 save
```

### Option B — Nginx Reverse Proxy

Install Nginx and create a site config at `/etc/nginx/sites-available/cadena-lgu`:

```nginx
server {
    listen 80;
    server_name your-domain.gov.ph;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

```bash
# Enable site
ln -s /etc/nginx/sites-available/cadena-lgu /etc/nginx/sites-enabled/
nginx -t && systemctl reload nginx
```

### Option C — Docker (Recommended for Cloud)

```dockerfile
FROM node:22-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
EXPOSE 3000
CMD ["node", "server.js"]
```

```bash
docker build -t cadena-lgu .
docker run -d -p 3000:3000 \
  -e DATABASE_URL="postgresql://..." \
  -e NEXT_PUBLIC_LGU_NAME="City Hall" \
  --name cadena-lgu cadena-lgu
```

### HTTPS / SSL

Use [Certbot](https://certbot.eff.org/) with Nginx for free SSL certificates:

```bash
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d your-domain.gov.ph
```

---

## Blockchain Integration (Cosmos SDK)

CadenaLGU can optionally anchor every ledger block hash to a public Cosmos SDK blockchain for irrefutable, publicly verifiable state history.

### How It Works

Every government action (budget approval, bid award, fund release, etc.) writes a block to the local PostgreSQL ledger. The SHA-256 hash of each block is anchored on-chain via one of two methods:

#### Method 1: Memo-based Transactions (Default)
The hash is included as the `memo` field in a standard `MsgSend` bank transaction:
```
memo: "cadenaLgu:<ACTION_TYPE>:<blockHash>"
```
Gas cost is negligible on most Cosmos chains.

#### Method 2: CosmWasm Smart Contract (Advanced)
For programmatic on-chain verification, the payload is submitted directly to a deployed CosmWasm contract via `MsgExecuteContract`. Verifiers can query the contract state map to retrieve hash histories.

### Enabling Blockchain Anchoring

Set `BLOCKCHAIN_ENABLED=true` in `.env.local` and fill in all `BLOCKCHAIN_*` variables. Restart the server. You will see:

```
[BlockchainService] Block anchored on-chain ✓  txHash: ABC123...
```

Verify by looking up the transaction hash in the chain's block explorer and confirming the `memo` matches the ledger block hash shown in the Public Transparency Portal.

---

## Architecture Notes

- **Database**: PostgreSQL. All schema is created automatically on boot via `src/lib/db.ts`. No external ORM — raw `pg` queries for full control and performance.
- **Auth**: Session stored in `localStorage` (JSON). Role-based routing enforced on the client (`AuthContext`) and API level.
- **Cryptography**: RSA-2048 key pairs for executives and vendors. Signing uses Node.js built-in `crypto` module (SHA256withRSA). Private keys are shown once and never stored server-side.
- **Ledger**: Each mutation appended as a linked block (SHA-256 hash of payload + previous hash). Stored in `blocks` table in PostgreSQL.
- **Vendor Portal**: Role-gated — vendors see only their own awarded contracts, identified at login via `vendor_id` stored in session.
- **Disbursement Pipeline**: 8-step fund release workflow with per-step signatory key verification, including configurable multi-sig slots for treasury dispatch.
