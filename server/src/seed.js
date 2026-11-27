// Demo data. Runs automatically the first time the server starts with an empty database,
// so the app has something to show. Demo logins are listed in the README.
import bcrypt from 'bcryptjs';
import { query, transaction } from './db.js';

const DEMO_PASSWORD = 'Demo@123';

const USERS = [
  ['Asha Admin', 'admin@wms.test', 'admin'],
  ['Manav Manager', 'manager@wms.test', 'manager'],
  ['Sita Staff', 'staff@wms.test', 'staff'],
];
const CATEGORIES = ['Pharma', 'Food & Beverage', 'FMCG', 'Packaging'];
const SUPPLIERS = [
  ['Gujarat Medico Distributors', '0265-555-0101', 'orders@gujaratmedico.test', 'Alkapuri, Vadodara'],
  ['Sayaji Foods Pvt Ltd', '0265-555-0102', 'sales@sayajifoods.test', 'Makarpura GIDC, Vadodara'],
  ['Narmada Consumer Goods', '0261-555-0103', 'hello@narmadagoods.test', 'Udhna, Surat'],
  ['PackRight Industries', '079-555-0104', 'info@packright.test', 'Naroda, Ahmedabad'],
];
// [sku, name, category index, supplier index, unit, price, reorder level, location]
const PRODUCTS = [
  ['PH-1001', 'Paracetamol 500mg (strip of 10)', 0, 0, 'strip', 18.5, 200, 'A-01-01'],
  ['PH-1002', 'Cough Syrup 100ml', 0, 0, 'bottle', 85, 60, 'A-01-02'],
  ['PH-1003', 'ORS Sachet 21g', 0, 0, 'sachet', 22, 150, 'A-02-01'],
  ['PH-1004', 'Antiseptic Liquid 500ml', 0, 0, 'bottle', 165, 40, 'A-02-02'],
  ['FB-2001', 'Basmati Rice 5kg', 1, 1, 'bag', 620, 30, 'B-01-01'],
  ['FB-2002', 'Sunflower Oil 1L', 1, 1, 'pouch', 145, 80, 'B-01-02'],
  ['FB-2003', 'Mango Juice 1L', 1, 1, 'pack', 110, 50, 'B-02-01'],
  ['FB-2004', 'Glucose Biscuits 800g', 1, 1, 'pack', 95, 70, 'B-02-02'],
  ['FM-3001', 'Bath Soap 125g (pack of 4)', 2, 2, 'pack', 160, 60, 'C-01-01'],
  ['FM-3002', 'Detergent Powder 1kg', 2, 2, 'pack', 130, 50, 'C-01-02'],
  ['FM-3003', 'Toothpaste 150g', 2, 2, 'tube', 98, 80, 'C-02-01'],
  ['PK-4001', 'Corrugated Box 12x10x8', 3, 3, 'pcs', 24, 300, 'D-01-01'],
  ['PK-4002', 'Packing Tape 48mm', 3, 3, 'roll', 42, 100, 'D-01-02'],
  ['PK-4003', 'Bubble Wrap Roll 50m', 3, 3, 'roll', 480, 15, 'D-02-01'],
];
// [sku, batch no, expiry in days from today (null = never), received qty, received N days ago]
const BATCHES = [
  ['PH-1001', 'PCM-A1', -5, 120, 13], ['PH-1001', 'PCM-B2', 240, 600, 6],
  ['PH-1002', 'CS-11', 20, 45, 12], ['PH-1002', 'CS-12', 300, 90, 4],
  ['PH-1003', 'ORS-07', 400, 130, 10],
  ['PH-1004', 'ANT-03', 500, 35, 9],
  ['FB-2001', 'RICE-21', 330, 75, 11],
  ['FB-2002', 'OIL-08', 150, 60, 8], ['FB-2002', 'OIL-09', 210, 140, 3],
  ['FB-2003', 'MJ-31', 12, 40, 12], ['FB-2003', 'MJ-32', 95, 60, 5],
  ['FB-2004', 'GB-13', -4, 18, 13], ['FB-2004', 'GB-14', 180, 55, 7],
  ['FM-3001', 'SOAP-5', 700, 180, 10],
  ['FM-3002', 'DET-9', 600, 44, 9],
  ['FM-3003', 'TP-22', 450, 210, 6],
  ['PK-4001', 'BOX-01', null, 900, 13],
  ['PK-4002', 'TAPE-01', null, 85, 11],
  ['PK-4003', 'BW-01', null, 22, 8],
];
// [sku, quantity issued, N days ago, note]
const ISSUES = [
  ['PH-1001', 150, 5, 'Order #4101 - City Medical Store'], ['PH-1001', 90, 2, 'Order #4117'],
  ['PH-1002', 25, 3, 'Order #4109'], ['PH-1003', 40, 6, 'Order #4098'],
  ['FB-2001', 30, 7, 'Order #4090 - Shree Kirana'], ['FB-2001', 20, 1, 'Order #4121'],
  ['FB-2002', 70, 2, 'Order #4116'], ['FB-2003', 35, 4, 'Order #4104'],
  ['FM-3001', 60, 5, 'Order #4100'], ['FM-3002', 20, 3, 'Order #4110'],
  ['FM-3003', 75, 1, 'Order #4122'], ['PK-4001', 420, 4, 'Dispatch packing'],
  ['PK-4001', 260, 0, 'Dispatch packing'], ['PK-4002', 30, 2, 'Dispatch packing'],
  ['PK-4003', 10, 1, 'Dispatch packing'],
];

export async function seedIfEmpty() {
  const { rows } = await query('SELECT COUNT(*)::int AS n FROM users');
  if (rows[0].n > 0) return;

  const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
  await transaction(async (tx) => {
    const userIds = [];
    for (const [name, email, role] of USERS) {
      const r = await tx.query(
        'INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id',
        [name, email, hash, role]
      );
      userIds.push(r.rows[0].id);
    }
    const catIds = [];
    for (const name of CATEGORIES) {
      const r = await tx.query('INSERT INTO categories (name) VALUES ($1) RETURNING id', [name]);
      catIds.push(r.rows[0].id);
    }
    const supIds = [];
    for (const s of SUPPLIERS) {
      const r = await tx.query(
        'INSERT INTO suppliers (name, phone, email, address) VALUES ($1, $2, $3, $4) RETURNING id', s
      );
      supIds.push(r.rows[0].id);
    }
    const productIds = {};
    for (const [sku, name, cat, sup, unit, price, reorder, location] of PRODUCTS) {
      const r = await tx.query(
        `INSERT INTO products (sku, name, category_id, supplier_id, unit, price, reorder_level, location)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
        [sku, name, catIds[cat], supIds[sup], unit, price, reorder, location]
      );
      productIds[sku] = r.rows[0].id;
    }
    for (const [sku, batchNo, expiryDays, qty, daysAgo] of BATCHES) {
      const b = await tx.query(
        `INSERT INTO batches (product_id, batch_no, expiry_date, quantity)
         VALUES ($1, $2, CURRENT_DATE + $3::int, $4) RETURNING id`,
        [productIds[sku], batchNo, expiryDays, qty]
      );
      await tx.query(
        `INSERT INTO stock_movements (product_id, batch_id, type, quantity, note, user_id, created_at)
         VALUES ($1, $2, 'IN', $3, 'Goods received', $4, now() - make_interval(days => $5::int))`,
        [productIds[sku], b.rows[0].id, qty, userIds[1], daysAgo]
      );
    }
    // Issue stock the same way the API does: earliest expiry first.
    for (const [sku, qty, daysAgo, note] of ISSUES) {
      let remaining = qty;
      const { rows: batches } = await tx.query(
        `SELECT id, quantity FROM batches WHERE product_id = $1 AND quantity > 0
         ORDER BY expiry_date ASC NULLS LAST, id ASC`,
        [productIds[sku]]
      );
      for (const batch of batches) {
        if (remaining === 0) break;
        const take = Math.min(batch.quantity, remaining);
        await tx.query('UPDATE batches SET quantity = quantity - $1 WHERE id = $2', [take, batch.id]);
        await tx.query(
          `INSERT INTO stock_movements (product_id, batch_id, type, quantity, note, user_id, created_at)
           VALUES ($1, $2, 'OUT', $3, $4, $5, now() - make_interval(days => $6::int))`,
          [productIds[sku], batch.id, take, note, userIds[2], daysAgo]
        );
        remaining -= take;
      }
    }
  });
  console.log('Demo data added (see README for demo logins)');
}
