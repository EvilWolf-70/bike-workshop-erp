-- Seed data matching src/services/api/* mock arrays

INSERT INTO customers (id, name, phone, whatsapp, address, created_at) VALUES
  ('c_1001', 'Arun Kumar', '9843211234', '9843211234', '12, Kamaraj Nagar, Nagercoil', '2025-02-11'),
  ('c_1002', 'Priya Ramachandran', '9976543210', '9976543210', '45 South Car Street, Nagercoil', '2025-08-03'),
  ('c_1003', 'Mohammed Ismail', '9500112233', '9840099887', '8 Beach Road, Colachel', '2024-11-20'),
  ('c_1004', 'Lakshmi Narayanan', '9787766554', '9787766554', '3rd Cross, Vadasery', '2026-07-22');

INSERT INTO vehicles (id, registration_number, brand, model, owner_id, engine_number, chassis_number, odometer, created_at) VALUES
  ('v_2001', 'TN 74 AB 4521', 'Honda', 'Activa 6G', 'c_1001', 'JF50E1234567', 'ME4JF509XL1234567', 18420, '2025-02-11'),
  ('v_2002', 'TN 74 CD 9012', 'Royal Enfield', 'Classic 350', 'c_1001', 'RE350X998812', 'ME3RE3509L998812', 9120, '2025-05-20'),
  ('v_2003', 'TN 86 EF 3345', 'TVS', 'Apache RTR 160', 'c_1002', 'TV160R445218', 'MD6TV160RL445218', 6210, '2025-08-03'),
  ('v_2004', 'TN 86 GH 7788', 'Bajaj', 'Pulsar NS200', 'c_1003', 'BJ200N778812', 'MD2BJ200NL778812', 24680, '2024-11-20');

INSERT INTO inventory_items (id, name, category, quantity, purchase_price, selling_price, low_stock_level, updated_at) VALUES
  ('i_5001', 'Engine oil (1L)', 'Consumables', 24, 320, 480, 10, '2026-07-20'),
  ('i_5002', 'Oil filter', 'Engine', 18, 80, 120, 8, '2026-07-18'),
  ('i_5003', 'Air filter', 'Engine', 6, 110, 180, 8, '2026-07-15'),
  ('i_5004', 'Front brake pads', 'Brakes', 5, 420, 650, 6, '2026-07-22'),
  ('i_5005', 'Spark plug', 'Engine', 30, 90, 150, 12, '2026-07-10'),
  ('i_5006', 'Chain sprocket kit', 'Body', 3, 950, 1450, 4, '2026-07-24'),
  ('i_5007', 'Battery (12V)', 'Electrical', 7, 1100, 1650, 3, '2026-07-05'),
  ('i_5008', 'Tubeless tyre 90/90-17', 'Tyres', 9, 1400, 1950, 4, '2026-06-28');

INSERT INTO job_cards (
  id, job_card_number, vehicle_id,
  vehicle_registration, vehicle_brand, vehicle_model,
  customer_id, customer_name, customer_phone,
  complaint, inspection_notes, assigned_mechanic,
  parts, labour_cost, status, created_at, updated_at
) VALUES
(
  'j_3001', 'JC-1042', 'v_2001',
  'TN 74 AB 4521', 'Honda', 'Activa 6G',
  'c_1001', 'Arun Kumar', '9843211234',
  'Engine making noise while starting, poor pickup',
  'Air filter clogged. Spark plug worn. Engine oil overdue.',
  'Selvam',
  '[{"id":"p1","name":"Engine oil (1L)","quantity":1,"unitPrice":420},{"id":"p2","name":"Air filter","quantity":1,"unitPrice":180},{"id":"p3","name":"Spark plug","quantity":1,"unitPrice":150}]'::jsonb,
  300, 'In Progress', '2026-07-24', '2026-07-25'
),
(
  'j_3002', 'JC-1041', 'v_2003',
  'TN 86 EF 3345', 'TVS', 'Apache RTR 160',
  'c_1002', 'Priya Ramachandran', '9976543210',
  'Brakes feel loose',
  'Front brake pads worn beyond limit.',
  'Karthik',
  '[{"id":"p1","name":"Front brake pads","quantity":1,"unitPrice":650}]'::jsonb,
  200, 'Pending', '2026-07-25', '2026-07-25'
),
(
  'j_3003', 'JC-1040', 'v_2004',
  'TN 86 GH 7788', 'Bajaj', 'Pulsar NS200',
  'c_1003', 'Mohammed Ismail', '9500112233',
  'Routine service',
  'All systems checked, within normal range.',
  'Ravi',
  '[{"id":"p1","name":"Engine oil (1L)","quantity":1,"unitPrice":480},{"id":"p2","name":"Oil filter","quantity":1,"unitPrice":120}]'::jsonb,
  250, 'Delivered', '2026-06-29', '2026-06-29'
);

INSERT INTO bills (
  id, invoice_number, job_card_id, job_card_number,
  customer_name, customer_phone, customer_address,
  vehicle_registration, vehicle_brand, vehicle_model,
  parts, labour_cost, discount_percent, gst_percent,
  payment_method, status, created_at
) VALUES (
  'b_4001', 'INV-1001', 'j_3003', 'JC-1040',
  'Mohammed Ismail', '9500112233', '8 Beach Road, Colachel',
  'TN 86 GH 7788', 'Bajaj', 'Pulsar NS200',
  '[{"id":"p1","name":"Engine oil (1L)","quantity":1,"unitPrice":480},{"id":"p2","name":"Oil filter","quantity":1,"unitPrice":120}]'::jsonb,
  250, 0, 18, 'UPI', 'Paid', '2026-06-29'
);

INSERT INTO workshop_profile (id, workshop_name, owner_name, gst_number, address, phone, invoice_footer) VALUES (
  1,
  'Gear & Grease Motor Works',
  'S. Vijayakumar',
  '33ABCDE1234F1Z5',
  '14 Kamaraj Road, Nagercoil, Tamil Nadu 629001',
  '9843200000',
  'Thank you for servicing with us. Parts carry a 30-day workshop warranty. Please retain this invoice for warranty claims.'
);
