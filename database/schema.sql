-- SRT & Co. Billing System - PostgreSQL schema
-- Run:  psql "$DATABASE_URL" -f database/schema.sql
-- Money is stored as NUMERIC(14,2): exact decimal, no floating-point errors.

CREATE TABLE IF NOT EXISTS admins (
  id            SERIAL PRIMARY KEY,
  username      TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS customers (
  id         SERIAL PRIMARY KEY,
  name       TEXT NOT NULL CHECK (length(trim(name)) > 0),
  village    TEXT NOT NULL DEFAULT '',
  phone      TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS customers_name_village_uq
  ON customers (lower(trim(name)), lower(trim(village)));

CREATE TABLE IF NOT EXISTS vegetables (
  id      SERIAL PRIMARY KEY,
  name_ta TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS bills (
  id               SERIAL PRIMARY KEY,
  bill_no          INTEGER NOT NULL UNIQUE,
  bill_date        DATE NOT NULL,
  customer_id      INTEGER NOT NULL REFERENCES customers(id),
  customer_name    TEXT NOT NULL,
  village          TEXT NOT NULL DEFAULT '',
  previous_balance NUMERIC(14,2) NOT NULL DEFAULT 0,
  bill_total       NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (bill_total >= 0),
  payment          NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (payment >= 0),
  total_balance    NUMERIC(14,2) NOT NULL DEFAULT 0,
  total_weight     NUMERIC(14,3) NOT NULL DEFAULT 0,
  total_bags       NUMERIC(14,2) NOT NULL DEFAULT 0,
  adjustment       NUMERIC(14,2) NOT NULL DEFAULT 0,
  notes            TEXT NOT NULL DEFAULT '',
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS bills_date_idx     ON bills (bill_date DESC, bill_no DESC);
CREATE INDEX IF NOT EXISTS bills_customer_idx ON bills (customer_id);

CREATE TABLE IF NOT EXISTS bill_items (
  id             SERIAL PRIMARY KEY,
  bill_id        INTEGER NOT NULL REFERENCES bills(id) ON DELETE CASCADE,
  line_no        INTEGER NOT NULL,
  vegetable_name TEXT NOT NULL DEFAULT '',
  rate           NUMERIC(14,2) NOT NULL CHECK (rate >= 0),
  weight         NUMERIC(14,3) NOT NULL DEFAULT 0 CHECK (weight >= 0),
  bags           NUMERIC(14,2) NOT NULL CHECK (bags >= 0),
  amount         NUMERIC(14,2) NOT NULL,
  UNIQUE (bill_id, line_no)
);

-- Customer ledger. Positive = customer owes more, negative = customer paid.
-- Outstanding balance of a customer = SUM(amount).
CREATE TABLE IF NOT EXISTS ledger (
  id          SERIAL PRIMARY KEY,
  customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  bill_id     INTEGER REFERENCES bills(id) ON DELETE CASCADE,
  entry_type  TEXT NOT NULL CHECK (entry_type IN ('opening','bill','payment','adjustment')),
  entry_date  DATE NOT NULL,
  amount      NUMERIC(14,2) NOT NULL,
  note        TEXT NOT NULL DEFAULT '',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ledger_customer_idx ON ledger (customer_id, entry_date, id);
CREATE INDEX IF NOT EXISTS ledger_bill_idx     ON ledger (bill_id);

CREATE OR REPLACE VIEW customer_summary AS
SELECT c.id, c.name, c.village, c.phone, c.created_at,
       COALESCE(SUM(l.amount) FILTER (WHERE l.entry_type = 'opening'), 0)  AS opening_balance,
       COALESCE(SUM(l.amount) FILTER (WHERE l.entry_type = 'bill'), 0)     AS total_purchases,
       COALESCE(-SUM(l.amount) FILTER (WHERE l.entry_type = 'payment'), 0) AS total_payments,
       COALESCE(SUM(l.amount), 0)                                          AS outstanding
FROM customers c
LEFT JOIN ledger l ON l.customer_id = c.id
GROUP BY c.id;
