-- Warehouse Management System schema (PostgreSQL)

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'staff' CHECK (role IN ('admin', 'manager', 'staff')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS categories (
  id   SERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS suppliers (
  id      SERIAL PRIMARY KEY,
  name    TEXT NOT NULL,
  phone   TEXT,
  email   TEXT,
  address TEXT
);

CREATE TABLE IF NOT EXISTS products (
  id            SERIAL PRIMARY KEY,
  sku           TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL,
  category_id   INT REFERENCES categories(id) ON DELETE SET NULL,
  supplier_id   INT REFERENCES suppliers(id) ON DELETE SET NULL,
  unit          TEXT NOT NULL DEFAULT 'pcs',
  price         NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (price >= 0),
  reorder_level INT NOT NULL DEFAULT 10 CHECK (reorder_level >= 0),
  location      TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- A product's stock is stored per batch. Product quantity = SUM(batches.quantity).
CREATE TABLE IF NOT EXISTS batches (
  id          SERIAL PRIMARY KEY,
  product_id  INT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  batch_no    TEXT NOT NULL,
  expiry_date DATE,
  quantity    INT NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  UNIQUE (product_id, batch_no)
);

-- Every stock change is recorded here (audit trail).
CREATE TABLE IF NOT EXISTS stock_movements (
  id         SERIAL PRIMARY KEY,
  product_id INT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  batch_id   INT REFERENCES batches(id) ON DELETE SET NULL,
  type       TEXT NOT NULL CHECK (type IN ('IN', 'OUT')),
  quantity   INT NOT NULL CHECK (quantity > 0),
  note       TEXT,
  user_id    INT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_batches_product ON batches (product_id);
CREATE INDEX IF NOT EXISTS idx_movements_product ON stock_movements (product_id);
CREATE INDEX IF NOT EXISTS idx_movements_created ON stock_movements (created_at);
