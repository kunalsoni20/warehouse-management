import { Router } from 'express';
import { query, transaction } from '../db.js';
import { httpError, paging, positiveInt } from '../utils.js';

// One stock entry may not exceed this. Keeps product totals far below the database's INTEGER limit.
const MAX_QUANTITY = 1000000;

const router = Router();

// POST /api/stock/in - receive goods into a batch.
// Body: { product_id, quantity, batch_no, expiry_date?, note? }
router.post('/in', async (req, res) => {
  const productId = positiveInt(req.body.product_id, 'Product');
  const quantity = positiveInt(req.body.quantity, 'Quantity', MAX_QUANTITY);
  const batchNo = String(req.body.batch_no || '').trim();
  const expiry = req.body.expiry_date || null;
  if (!batchNo) throw httpError(400, 'Batch number is required');
  if (expiry && !/^\d{4}-\d{2}-\d{2}$/.test(expiry)) throw httpError(400, 'Expiry date must be YYYY-MM-DD');

  const result = await transaction(async (tx) => {
    const product = await tx.query('SELECT id FROM products WHERE id = $1', [productId]);
    if (!product.rows[0]) throw httpError(404, 'Product not found');

    // Create the batch, or add to it if this batch number already exists for the product.
    const batch = await tx.query(
      `INSERT INTO batches (product_id, batch_no, expiry_date, quantity)
       VALUES ($1, $2, $3::date, $4)
       ON CONFLICT (product_id, batch_no) DO UPDATE
         SET quantity = batches.quantity + EXCLUDED.quantity,
             expiry_date = COALESCE(EXCLUDED.expiry_date, batches.expiry_date)
       RETURNING id, quantity`,
      [productId, batchNo, expiry, quantity]
    );
    await tx.query(
      `INSERT INTO stock_movements (product_id, batch_id, type, quantity, note, user_id)
       VALUES ($1, $2, 'IN', $3, $4, $5)`,
      [productId, batch.rows[0].id, quantity, req.body.note || null, req.user.id]
    );
    return batch.rows[0];
  });
  res.status(201).json({ batch_id: result.id, batch_quantity: result.quantity });
});

// POST /api/stock/out - issue goods using FEFO (First Expiry, First Out):
// the batch that expires soonest is used first, so nothing is left to expire on the shelf.
// Body: { product_id, quantity, note? }
router.post('/out', async (req, res) => {
  const productId = positiveInt(req.body.product_id, 'Product');
  const quantity = positiveInt(req.body.quantity, 'Quantity', MAX_QUANTITY);

  const used = await transaction(async (tx) => {
    // FOR UPDATE locks these rows so two people issuing at the same moment
    // cannot both take the same stock.
    const { rows: batches } = await tx.query(
      `SELECT id, batch_no, quantity FROM batches
       WHERE product_id = $1 AND quantity > 0
       ORDER BY expiry_date ASC NULLS LAST, id ASC
       FOR UPDATE`,
      [productId]
    );
    const available = batches.reduce((sum, b) => sum + b.quantity, 0);
    if (available < quantity) {
      throw httpError(400, `Not enough stock: ${available} available, ${quantity} requested`);
    }

    let remaining = quantity;
    const picked = [];
    for (const batch of batches) {
      if (remaining === 0) break;
      const take = Math.min(batch.quantity, remaining);
      await tx.query('UPDATE batches SET quantity = quantity - $1 WHERE id = $2', [take, batch.id]);
      await tx.query(
        `INSERT INTO stock_movements (product_id, batch_id, type, quantity, note, user_id)
         VALUES ($1, $2, 'OUT', $3, $4, $5)`,
        [productId, batch.id, take, req.body.note || null, req.user.id]
      );
      picked.push({ batch_no: batch.batch_no, quantity: take });
      remaining -= take;
    }
    return picked;
  });
  res.status(201).json({ picked: used });
});

// GET /api/stock/movements?product_id=&type=IN|OUT&page=1&limit=15
router.get('/movements', async (req, res) => {
  const { page, limit, offset } = paging(req.query, 15);
  const where = [];
  const params = [];
  if (req.query.product_id) {
    params.push(Number(req.query.product_id));
    where.push(`m.product_id = $${params.length}`);
  }
  if (req.query.type === 'IN' || req.query.type === 'OUT') {
    params.push(req.query.type);
    where.push(`m.type = $${params.length}`);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const count = await query(`SELECT COUNT(*)::int AS total FROM stock_movements m ${whereSql}`, params);
  const list = await query(
    `SELECT m.id, m.type, m.quantity, m.note, m.created_at,
            p.name AS product, p.sku, b.batch_no, u.name AS user_name
     FROM stock_movements m
     JOIN products p ON p.id = m.product_id
     LEFT JOIN batches b ON b.id = m.batch_id
     LEFT JOIN users u ON u.id = m.user_id
     ${whereSql}
     ORDER BY m.created_at DESC, m.id DESC
     LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, limit, offset]
  );
  const total = count.rows[0].total;
  res.json({ items: list.rows, total, page, pages: Math.max(1, Math.ceil(total / limit)) });
});

// GET /api/stock/batches?days=30 - batches in stock that are expired or expire within N days.
// Without "days", returns every batch that has stock.
router.get('/batches', async (req, res) => {
  const days = req.query.days ? positiveInt(req.query.days, 'Days') : null;
  const { rows } = await query(
    `SELECT b.id, b.batch_no, b.quantity, to_char(b.expiry_date, 'YYYY-MM-DD') AS expiry_date,
            (b.expiry_date - CURRENT_DATE)::int AS days_left,
            p.id AS product_id, p.name AS product, p.sku, p.unit
     FROM batches b JOIN products p ON p.id = b.product_id
     WHERE b.quantity > 0
       AND ($1::int IS NULL OR b.expiry_date <= CURRENT_DATE + $1::int)
     ORDER BY b.expiry_date ASC NULLS LAST, p.name`,
    [days]
  );
  res.json(rows);
});

export default router;
