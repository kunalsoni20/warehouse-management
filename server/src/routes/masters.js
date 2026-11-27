// Categories and suppliers ("master data"). Everyone can read; managers and admins can
// add or edit; only admins can delete.
import { Router } from 'express';
import { query } from '../db.js';
import { requireRole } from '../middleware/auth.js';
import { httpError } from '../utils.js';

export const categories = Router();

categories.get('/', async (req, res) => {
  const { rows } = await query(
    `SELECT c.id, c.name, COUNT(p.id)::int AS product_count
     FROM categories c LEFT JOIN products p ON p.category_id = c.id
     GROUP BY c.id ORDER BY c.name`
  );
  res.json(rows);
});

categories.post('/', requireRole('admin', 'manager'), async (req, res) => {
  const name = String(req.body.name || '').trim();
  if (!name) throw httpError(400, 'Name is required');
  const { rows } = await query('INSERT INTO categories (name) VALUES ($1) RETURNING id, name', [name]);
  res.status(201).json(rows[0]);
});

categories.put('/:id', requireRole('admin', 'manager'), async (req, res) => {
  const name = String(req.body.name || '').trim();
  if (!name) throw httpError(400, 'Name is required');
  const { rows } = await query('UPDATE categories SET name = $1 WHERE id = $2 RETURNING id, name', [
    name, Number(req.params.id),
  ]);
  if (!rows[0]) throw httpError(404, 'Category not found');
  res.json(rows[0]);
});

categories.delete('/:id', requireRole('admin'), async (req, res) => {
  const { rows } = await query('DELETE FROM categories WHERE id = $1 RETURNING id', [Number(req.params.id)]);
  if (!rows[0]) throw httpError(404, 'Category not found');
  res.json({ ok: true });
});

export const suppliers = Router();

function readSupplier(body) {
  const name = String(body.name || '').trim();
  if (!name) throw httpError(400, 'Name is required');
  const clean = (v) => String(v || '').trim() || null;
  return [name, clean(body.phone), clean(body.email), clean(body.address)];
}

suppliers.get('/', async (req, res) => {
  const { rows } = await query(
    `SELECT s.*, COUNT(p.id)::int AS product_count
     FROM suppliers s LEFT JOIN products p ON p.supplier_id = s.id
     GROUP BY s.id ORDER BY s.name`
  );
  res.json(rows);
});

suppliers.post('/', requireRole('admin', 'manager'), async (req, res) => {
  const { rows } = await query(
    'INSERT INTO suppliers (name, phone, email, address) VALUES ($1, $2, $3, $4) RETURNING *',
    readSupplier(req.body)
  );
  res.status(201).json(rows[0]);
});

suppliers.put('/:id', requireRole('admin', 'manager'), async (req, res) => {
  const { rows } = await query(
    'UPDATE suppliers SET name = $1, phone = $2, email = $3, address = $4 WHERE id = $5 RETURNING *',
    [...readSupplier(req.body), Number(req.params.id)]
  );
  if (!rows[0]) throw httpError(404, 'Supplier not found');
  res.json(rows[0]);
});

suppliers.delete('/:id', requireRole('admin'), async (req, res) => {
  const { rows } = await query('DELETE FROM suppliers WHERE id = $1 RETURNING id', [Number(req.params.id)]);
  if (!rows[0]) throw httpError(404, 'Supplier not found');
  res.json({ ok: true });
});
