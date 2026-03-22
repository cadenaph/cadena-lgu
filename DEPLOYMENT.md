# eGovChain LGU - Deployment & Installation Guide

This guide outlines the complete process for deploying the eGovChain-LGU Next.js application to a bare-metal Linux or cloud server using PM2 for process management and NGINX as a reverse proxy.

## 1. System Prerequisites

The target server should be running a modern Linux distribution (e.g., Ubuntu 22.04 LTS or 24.04 LTS).

Ensure the following dependencies are installed:
- **Node.js** (v18.x or v20.x)
- **npm** or **yarn**
- **Git**
- **PM2** (Process Manager for Node.js)
- **NGINX** (Web Server & Reverse Proxy)
- **PostgreSQL** (v14+) - *Optional if using an external DB cluster, required if hosting DB locally.*

```bash
# Install Node.js & npm (Using NodeSource)
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install PM2 Globally
sudo npm install -g pm2

# Install NGINX
sudo apt-get install -y nginx
```

## 2. PostgreSQL Database Setup (If Hosting Locally)

Ensure your database is provisioned and ready to accept connections.

```bash
sudo apt install postgresql postgresql-contrib
sudo -u postgres psql
```

Inside the PostgreSQL prompt, create the database and user:
```sql
CREATE DATABASE egovchain;
CREATE USER egovadmin WITH ENCRYPTED PASSWORD 'your_secure_password';
GRANT ALL PRIVILEGES ON DATABASE egovchain TO egovadmin;
\q
```

## 3. Clone Repository & Install Dependencies

Clone the LGU codebase into your desired deployment directory (e.g., `/var/www/egovchain-lgu`).

```bash
cd /var/www
git clone https://github.com/your-org/egovchain-lgu.git
cd egovchain-lgu

# Install necessary Node modules
npm install
```

## 4. Environment Configuration

Copy the example environment template and populate your specific LGU variables and database connection string.

```bash
cp .env.example .env.local
nano .env.local
```

Ensure the following core variables are correctly set:
```env
# System Wide Variables
NEXT_PUBLIC_LGU_NAME="City of X"
NEXT_PUBLIC_LGU_REGION="Region X"

# Postgres Database URL
DATABASE_URL="postgresql://egovadmin:your_secure_password@localhost:5432/egovchain"

# Authentication Secrets
JWT_SECRET="generate_a_strong_random_secret_here"

# Blockchain Target (Native AppChain or Legacy Cosmos Bank)
BLOCKCHAIN_ANCHOR_MODE="native"
```

## 5. Build the Next.js Application

Compile the React frontend and serverless API functions into an optimized production build.

```bash
npm run build
```

## 6. PM2 Process Initialization

Use PM2 to run the application dynamically in the background. PM2 will automatically restart the Node process if it crashes.

```bash
# Start the production build using PM2
pm2 start npm --name "egovchain-lgu" -- run start

# Save the PM2 list so it restarts on system reboot
pm2 save
pm2 startup
```

## 7. NGINX Reverse Proxy Configuration

Configure NGINX to route public port 80/443 traffic directly to the internal Next.js PM2 process running on port 3000.

Create a new NGINX server block:
```bash
sudo nano /etc/nginx/sites-available/egovchain
```

Paste the following configuration (replace `lgu.example.gov.ph` with your actual domain):
```nginx
server {
    listen 80;
    server_name lgu.example.gov.ph;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        
        # Real IP Forwarding
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Enable the site and reload NGINX:
```bash
sudo ln -s /etc/nginx/sites-available/egovchain /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

## 8. SSL / HTTPS Setup (Certbot)

It is strictly required to secure government deployments with SSL. 

```bash
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d lgu.example.gov.ph
```
Follow the Certbot prompts to finalize the HTTPS configuration and enforce redirection.

## 9. Final Verification

The platform should now be live at `https://lgu.example.gov.ph`. Log in using the default Admin seed credentials (you will be forcefully prompted to update your password on the first login).
