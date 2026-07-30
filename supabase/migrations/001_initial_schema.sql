-- Bike Workshop ERP — Supabase schema
-- Matches the TypeScript types in src/types/

-- ---------------------------------------------------------------------------
-- Enums (stored as TEXT + CHECK for simpler Supabase JS mapping)
-- ---------------------------------------------------------------------------

CREATE TABLE customers (
  id              TEXT PRIMARY KEY,
  name            TEXT NOT NULL,
  phone           TEXT NOT NULL,
  whatsapp        TEXT NOT NULL,
  address         TEXT NOT NULL DEFAULT '',
  created_at      DATE NOT NULL DEFAULT CURRENT_DATE,
  CONSTRAINT customers_phone_unique UNIQUE (phone)
);

CREATE TABLE vehicles (
  id                    TEXT PRIMARY KEY,
  registration_number   TEXT NOT NULL,
  brand                 TEXT NOT NULL,
  model                 TEXT NOT NULL,
  owner_id              TEXT NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  engine_number         TEXT NOT NULL DEFAULT '',
  chassis_number        TEXT NOT NULL DEFAULT '',
  odometer              INTEGER NOT NULL DEFAULT 0,
  created_at            DATE NOT NULL DEFAULT CURRENT_DATE,
  CONSTRAINT vehicles_registration_unique UNIQUE (registration_number)
);

CREATE TABLE inventory_items (
  id                TEXT PRIMARY KEY,
  name              TEXT NOT NULL,
  category          TEXT NOT NULL,
  quantity          INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  purchase_price    NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (purchase_price >= 0),
  selling_price     NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (selling_price >= 0),
  low_stock_level   INTEGER NOT NULL DEFAULT 0 CHECK (low_stock_level >= 0),
  updated_at        DATE NOT NULL DEFAULT CURRENT_DATE,
  CONSTRAINT inventory_items_name_unique UNIQUE (name)
);

CREATE TABLE job_cards (
  id                    TEXT PRIMARY KEY,
  job_card_number       TEXT NOT NULL,
  vehicle_id            TEXT NOT NULL REFERENCES vehicles(id) ON DELETE RESTRICT,
  vehicle_registration  TEXT NOT NULL,
  vehicle_brand         TEXT NOT NULL,
  vehicle_model         TEXT NOT NULL,
  customer_id           TEXT NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  customer_name         TEXT NOT NULL,
  customer_phone        TEXT NOT NULL,
  complaint             TEXT NOT NULL,
  inspection_notes      TEXT NOT NULL DEFAULT '',
  assigned_mechanic     TEXT NOT NULL,
  parts                 JSONB NOT NULL DEFAULT '[]'::jsonb,
  labour_cost           NUMERIC(12, 2) NOT NULL DEFAULT 0,
  status                TEXT NOT NULL CHECK (status IN ('Pending', 'In Progress', 'Completed', 'Delivered')),
  created_at            DATE NOT NULL DEFAULT CURRENT_DATE,
  updated_at            DATE NOT NULL DEFAULT CURRENT_DATE,
  CONSTRAINT job_cards_number_unique UNIQUE (job_card_number)
);

CREATE TABLE bills (
  id                    TEXT PRIMARY KEY,
  invoice_number        TEXT NOT NULL,
  job_card_id           TEXT NOT NULL REFERENCES job_cards(id) ON DELETE RESTRICT,
  job_card_number       TEXT NOT NULL,
  customer_name         TEXT NOT NULL,
  customer_phone        TEXT NOT NULL,
  customer_address      TEXT NOT NULL DEFAULT '',
  vehicle_registration  TEXT NOT NULL,
  vehicle_brand         TEXT NOT NULL,
  vehicle_model         TEXT NOT NULL,
  parts                 JSONB NOT NULL DEFAULT '[]'::jsonb,
  labour_cost           NUMERIC(12, 2) NOT NULL DEFAULT 0,
  discount_percent      NUMERIC(5, 2) NOT NULL DEFAULT 0,
  gst_percent           NUMERIC(5, 2) NOT NULL DEFAULT 18,
  payment_method        TEXT NOT NULL CHECK (payment_method IN ('Cash', 'UPI', 'Card', 'Bank Transfer')),
  status                TEXT NOT NULL CHECK (status IN ('Unpaid', 'Paid')),
  created_at            DATE NOT NULL DEFAULT CURRENT_DATE,
  CONSTRAINT bills_invoice_unique UNIQUE (invoice_number),
  CONSTRAINT bills_job_card_unique UNIQUE (job_card_id)
);

CREATE TABLE workshop_profile (
  id              INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  workshop_name   TEXT NOT NULL,
  owner_name      TEXT NOT NULL DEFAULT '',
  gst_number      TEXT NOT NULL DEFAULT '',
  address         TEXT NOT NULL DEFAULT '',
  phone           TEXT NOT NULL,
  invoice_footer  TEXT NOT NULL DEFAULT '',
  logo_data_url   TEXT
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------

CREATE INDEX idx_vehicles_owner_id ON vehicles(owner_id);
CREATE INDEX idx_job_cards_vehicle_id ON job_cards(vehicle_id);
CREATE INDEX idx_job_cards_customer_id ON job_cards(customer_id);
CREATE INDEX idx_job_cards_updated_at ON job_cards(updated_at DESC);
CREATE INDEX idx_bills_created_at ON bills(created_at DESC);
CREATE INDEX idx_inventory_items_category ON inventory_items(category);

-- ---------------------------------------------------------------------------
-- Auto-number helpers
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION next_job_card_number()
RETURNS TEXT
LANGUAGE plpgsql
AS $$
DECLARE
  max_num INTEGER;
BEGIN
  SELECT COALESCE(MAX(CAST(SPLIT_PART(job_card_number, '-', 2) AS INTEGER)), 1040)
  INTO max_num
  FROM job_cards;

  RETURN 'JC-' || (max_num + 1)::TEXT;
END;
$$;

CREATE OR REPLACE FUNCTION next_invoice_number()
RETURNS TEXT
LANGUAGE plpgsql
AS $$
DECLARE
  max_num INTEGER;
BEGIN
  SELECT COALESCE(MAX(CAST(SPLIT_PART(invoice_number, '-', 2) AS INTEGER)), 1000)
  INTO max_num
  FROM bills;

  RETURN 'INV-' || (max_num + 1)::TEXT;
END;
$$;

-- ---------------------------------------------------------------------------
-- Atomic bill creation + stock decrement
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION create_bill_with_stock(
  p_id TEXT,
  p_job_card_id TEXT,
  p_discount_percent NUMERIC,
  p_gst_percent NUMERIC,
  p_payment_method TEXT,
  p_status TEXT
)
RETURNS bills
LANGUAGE plpgsql
AS $$
DECLARE
  v_job job_cards%ROWTYPE;
  v_customer customers%ROWTYPE;
  v_bill bills%ROWTYPE;
  v_part JSONB;
  v_inventory_id TEXT;
  v_qty INTEGER;
BEGIN
  IF EXISTS (SELECT 1 FROM bills WHERE job_card_id = p_job_card_id) THEN
    RAISE EXCEPTION 'This job card has already been billed.';
  END IF;

  SELECT * INTO v_job FROM job_cards WHERE id = p_job_card_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Selected job card could not be found.';
  END IF;

  SELECT * INTO v_customer FROM customers WHERE id = v_job.customer_id;

  INSERT INTO bills (
    id,
    invoice_number,
    job_card_id,
    job_card_number,
    customer_name,
    customer_phone,
    customer_address,
    vehicle_registration,
    vehicle_brand,
    vehicle_model,
    parts,
    labour_cost,
    discount_percent,
    gst_percent,
    payment_method,
    status,
    created_at
  ) VALUES (
    p_id,
    next_invoice_number(),
    v_job.id,
    v_job.job_card_number,
    v_job.customer_name,
    v_job.customer_phone,
    COALESCE(v_customer.address, ''),
    v_job.vehicle_registration,
    v_job.vehicle_brand,
    v_job.vehicle_model,
    v_job.parts,
    v_job.labour_cost,
    COALESCE(p_discount_percent, 0),
    COALESCE(p_gst_percent, 18),
    p_payment_method,
    p_status,
    CURRENT_DATE
  )
  RETURNING * INTO v_bill;

  FOR v_part IN SELECT * FROM jsonb_array_elements(v_job.parts)
  LOOP
    v_inventory_id := v_part->>'inventoryItemId';
    v_qty := COALESCE((v_part->>'quantity')::INTEGER, 0);

    IF v_inventory_id IS NOT NULL AND v_qty > 0 THEN
      UPDATE inventory_items
      SET
        quantity = GREATEST(0, quantity - v_qty),
        updated_at = CURRENT_DATE
      WHERE id = v_inventory_id;
    END IF;
  END LOOP;

  RETURN v_bill;
END;
$$;

-- ---------------------------------------------------------------------------
-- Row Level Security (open for MVP — tighten when auth is added)
-- ---------------------------------------------------------------------------

ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE vehicles ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE job_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE bills ENABLE ROW LEVEL SECURITY;
ALTER TABLE workshop_profile ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow all for customers" ON customers FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all for vehicles" ON vehicles FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all for inventory_items" ON inventory_items FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all for job_cards" ON job_cards FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all for bills" ON bills FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all for workshop_profile" ON workshop_profile FOR ALL USING (true) WITH CHECK (true);
