import { Router } from 'express';
import { query } from '../db.js';
import { requireRole } from '../middleware/auth.js';
import { httpError, paging } from '../utils.js';

const router = Router();

// Product list joined with category, supplier and total stock (sum of all batches).
const SELECT = `
  SELECT p.id, p.sku, p.name, p.unit, p.price::float AS price, p.reorder_level, p.location,
         p.category_id, p.supplier_id, c.name AS category, s.name AS supplier,
         COALESCE(st.qty, 0)::int AS quantity`;
const FROM = `
  FROM products p
  LEFT JOIN categories c ON c.id = p.category_id
  LEFT JOIN suppliers s ON s.id = p.supplier_id
  LEFT JOIN (SELECT product_id, SUM(quantity) AS qty FROM batches GROUP BY product_id) st
         ON st.product_id = p.id`;

// GET /api/products?search=&category_id=&low_stock=true&page=1&limit=10
router.get('/', async (req, res) => {
  const { page, limit, offset } = paging(req.query);
  const where = [];
  const params = [];
  if (req.query.search) {
    params.push(`%${req.query.search}%`);
    where.push(`(p.name ILIKE $${params.length} OR p.sku ILIKE $${params.length})`);
  }
  if (req.query.category_id) {
    params.push(Number(req.query.category_id));
    where.push(`p.category_id = $${params.length}`);
  }
  if (req.query.low_stock === 'true') where.push('COALESCE(st.qty, 0) <= p.reorder_level');
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const count = await query(`SELECT COUNT(*)::int AS total ${FROM} ${whereSql}`, params);
  const list = await query(
    `${SELECT} ${FROM} ${whereSql} ORDER BY p.name
     LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, limit, offset]
  );
  const total = count.rows[0].total;
  res.json({ items: list.rows, total, page, pages: Math.max(1, Math.ceil(total / limit)) });
});

// GET /api/products/sku/:sku - used by the barcode scanner.
router.get('/sku/:sku', async (req, res) => {
  const { rows } = await query(`${SELECT} ${FROM} WHERE p.sku = $1`, [req.params.sku.trim()]);
  if (!rows[0]) throw httpError(404, `No product with SKU "${req.params.sku}"`);
  res.json(rows[0]);
});

// GET /api/products/:id - one product with its batches.
router.get('/:id', async (req, res) => {
  const { rows } = await query(`${SELECT} ${FROM} WHERE p.id = $1`, [Number(req.params.id)]);
  if (!rows[0]) throw httpError(404, 'Product not found');
  const batches = await query(
    `SELECT id, batch_no, to_char(expiry_date, 'YYYY-MM-DD') AS expiry_date, quantity
     FROM batches WHERE product_id = $1 AND quantity > 0
     ORDER BY expiry_date ASC NULLS LAST, id ASC`,
    [rows[0].id]
  );
  res.json({ ...rows[0], batches: batches.rows });
});

function readProduct(body) {
  const sku = String(body.sku || '').trim();
  const name = String(body.name || '').trim();
  const price = Number(body.price ?? 0);
  const reorder = Number(body.reorder_level ?? 10);
  if (!sku || !name) throw httpError(400, 'SKU and name are required');
  if (!(price >= 0)) throw httpError(400, 'Price must be 0 or more');
  if (!Number.isInteger(reorder) || reorder < 0) throw httpError(400, 'Reorder level must be a whole number, 0 or more');
  return [
    sku, name,
    body.category_id ? Number(body.category_id) : null,
    body.supplier_id ? Number(body.supplier_id) : null,
    String(body.unit || 'pcs').trim(), price, reorder,
    String(body.location || '').trim() || null,
  ];
}

// POST /api/products (manager, admin)
router.post('/', requireRole('admin', 'manager'), async (req, res) => {
  const { rows } = await query(
    `INSERT INTO products (sku, name, category_id, supplier_id, unit, price, reorder_level, location)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
    readProduct(req.body)
  );
  res.status(201).json({ id: rows[0].id });
});

// PUT /api/products/:id (manager, admin)
router.put('/:id', requireRole('admin', 'manager'), async (req, res) => {
  const { rows } = await query(
    `UPDATE products SET sku = $1, name = $2, category_id = $3, supplier_id = $4,
            unit = $5, price = $6, reorder_level = $7, location = $8
     WHERE id = $9 RETURNING id`,
    [...readProduct(req.body), Number(req.params.id)]
  );
  if (!rows[0]) throw httpError(404, 'Product not found');
  res.json({ id: rows[0].id });
});

// DELETE /api/products/:id (admin only)
router.delete('/:id', requireRole('admin'), async (req, res) => {
  const { rows } = await query('DELETE FROM products WHERE id = $1 RETURNING id', [Number(req.params.id)]);
  if (!rows[0]) throw httpError(404, 'Product not found');
  res.json({ ok: true });
});

export default router;
