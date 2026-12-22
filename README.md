# SRT & Co. – Vegetable Commission Billing System

Full-stack billing application for SRT & Co., Oddanchatram. It follows the paper bill: same columns
(ரேட் / விபரம் / எடை / மூடை / தொகை), same balance format, same header, printed on A4 (or A5).

* **Frontend:** React + TypeScript + Tailwind CSS (Vite)
* **Backend:** Node.js + Express + TypeScript, JWT admin login
* **Database:** PostgreSQL (works with Supabase, Neon, Render, Railway or your own server)
* Money is stored as exact decimals (`NUMERIC(14,2)`) and calculated with integers – no floating point errors.

```
srt-billing/
├─ database/    schema.sql, seed.sql (vegetable names)
├─ backend/     API, calculation rules, tests, scripts
└─ frontend/    React app (bill form, print layout, history, customers, reports)
```

## 1. Install (local computer)

Requirements: Node.js 20+ and PostgreSQL 14+ (or Docker).

```bash
# 1. database  (Docker option; otherwise create a database called srt_billing in your own PostgreSQL)
docker compose up -d

# 2. install packages
npm run install:all

# 3. configure the backend
cp backend/.env.example backend/.env
#    edit backend/.env : DATABASE_URL, JWT_SECRET, ADMIN_PASSWORD, START_BILL_NO (e.g. 7952)

# 4. create tables, vegetable list and the first admin user (optional; API startup does this too)
cd backend && npm run db:init

# 5. (optional) load sample customers + the two example bills (7950, 7951)
npm run db:sample

# 6. run  (two terminals; the API idempotently applies database/schema.sql and database/seed.sql before serving)
cd backend  && npm run dev      # API  http://localhost:4000
cd frontend && npm run dev      # App  http://localhost:5173
```

On a new database, the first admin is created from `ADMIN_USERNAME` / `ADMIN_PASSWORD` in `backend/.env`.
Existing admin passwords are stored as bcrypt hashes; changing `.env` does not reset them. To reset an existing
admin password, run `npm --prefix backend run admin:reset-password -- admin` from the project root and enter
the new password twice at the hidden terminal prompt. Verify the login and authenticated session without displaying
the password or token with `npm --prefix backend run admin:verify-login -- admin` (requires both dev servers running).
To apply the configured username/password to one account safely, run
`npm --prefix backend run admin:configure` (upserts that username and verifies the proxied login and session; other admin
accounts and business records are preserved).
After logging in, you can also change the password in **Settings**.

## 2. How to use

1. **New Bill** → pick the customer (or *Add new customer*). The customer's outstanding balance is loaded into **Previous Balance** (you can still edit it).
2. Fill rows: Rate (₹/KG), Vegetable (dropdown or type), Weight (KG), and optionally Bags. **Amount = Rate per KG × Weight in KG** updates instantly; bags are tracked separately and do not affect the amount. Press **Enter** to jump to the next box; Enter on the last box adds a row.
3. Enter **Payment Received**. **Total Balance = Previous Balance + Current Bill − Payment** updates instantly.
4. **Save Bill**, **Save & Print**, or **Preview Bill**. On the bill page: **Print Bill**, **Download PDF**, A4/A5 switch.
5. **Bill History**: search by customer or bill number, filter by date, open, edit, reprint, PDF, delete (with confirmation), export to Excel.
6. **Customers**: balances, purchase/payment totals, full transaction history, *Receive Payment* (money received without a bill).
7. **Reports**: daily/monthly sales, outstanding, payments – all exportable to Excel. **Settings**: backup, password, vegetable list, language.

### How customer balances stay correct
Every customer has a ledger (`ledger` table). Saving a bill writes: *bill amount (+)*, *payment (−)* and, if you typed a previous balance
different from the system balance, a *correction* entry – so the customer's outstanding always equals the balance printed on the last bill.
Editing a bill rewrites only that bill's entries; deleting a bill removes them. Outstanding = sum of the ledger, never a stored number that can drift.

## 3. Tests
```bash
# backend tests use a separate database:  createdb srt_billing_test  (owner srt)
cd backend  && npm test     # 18 tests: calculations, validation, balances, auth, reports, Excel, backup, concurrency
cd frontend && npm test     # calculation tests for the browser
```
Verified calculation examples: ₹10/KG × 1, 10, 100, and 1,000 KG = ₹10, ₹100, ₹1,000, and ₹10,000; ₹50/KG × 1,000 KG = ₹50,000. Amounts use decimal-safe integer arithmetic.

## 4. Deployment

### Option A – one service (simplest): Render / Railway / any VPS
The backend serves the built React app, so you deploy one Node service plus a PostgreSQL database.
```bash
npm run install:all && npm run build
NODE_ENV=production node backend/dist/index.js     # run from the repository root folder (FRONTEND_DIST=frontend/dist)
```
Environment variables (production): `DATABASE_URL`, `DATABASE_SSL=1` (for cloud databases), `JWT_SECRET` (32+ random characters),
`ADMIN_USERNAME`, `ADMIN_PASSWORD`, `START_BILL_NO`, `FRONTEND_DIST=frontend/dist`, `PORT`.
First deploy: run `psql "$DATABASE_URL" -f database/schema.sql -f database/seed.sql` (or `npm --prefix backend run db:init`).
Render: *Build command* `npm run install:all && npm run build`, *Start command* `NODE_ENV=production node backend/dist/index.js`.

### Option B – Supabase database
Create a Supabase project → *SQL Editor* → paste `database/schema.sql` then `database/seed.sql` → run.
Use the *Connection string* (pooler, port 5432/6543) as `DATABASE_URL` with `DATABASE_SSL=1`. The backend is a normal Node service (Option A) – it only needs the connection string.

### Option C – VPS with PM2 + Nginx
```bash
npm i -g pm2 && NODE_ENV=production FRONTEND_DIST=frontend/dist pm2 start backend/dist/index.js --name srt-billing && pm2 save
```
Put Nginx (or Caddy) in front for HTTPS (`proxy_pass http://127.0.0.1:4000;`). Always use HTTPS in production.

## 5. Backups
* **In the app:** Settings → *Full Backup (JSON)* – customers, bills, items, ledger. Also Excel exports.
* **Server command:** `cd backend && npm run backup` writes `srt-backup-DATE.json`.
* **Database level (recommended, daily):** `pg_dump "$DATABASE_URL" -Fc -f srt-$(date +%F).dump` (cron). Restore with `pg_restore -d NEWDB file.dump`.

## 6. Security notes
Admin login with bcrypt-hashed password and 12-hour JWT; login rate limit; all `/api` routes except login need a token;
every input is validated on the server and amounts are recalculated on the server (the browser's amounts are never trusted);
SQL is fully parameterised. Set a strong `JWT_SECRET` and `ADMIN_PASSWORD`, and use HTTPS.

## 7. API summary (all under `/api`, Bearer token)
`POST /auth/login` · `GET/POST /customers` · `GET/PUT/DELETE /customers/:id` · `GET /customers/:id/ledger` · `POST /customers/:id/payments` ·
`GET/POST /bills` · `GET /bills/next-number` · `GET/PUT/DELETE /bills/:id` · `GET /dashboard` ·
`GET /reports/sales|outstanding|payments` · `GET /export/bills.xlsx|customers.xlsx|sales.xlsx` · `GET /admin/backup` · `GET/POST/DELETE /vegetables`

## 8. Notes
* The Murugan picture and SRT logo in `frontend/public` were cropped from your paper bill photo. Replace `murugan.jpg` and `logo.png` with higher-quality scans for sharper prints.
* The paper bill in your photo is smaller than A4; use the **A5** switch on the bill page to print at that size.
