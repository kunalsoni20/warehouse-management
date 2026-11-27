import { Router } from 'express';
import { query } from '../db.js';

const router = Router();

// Stock per product, reused by several queries below.
const STOCK = `
  SELECT p.id, p.sku, p.name, p.unit, p.price, p.reorder_level, p.category_id,
         COALESCE(SUM(b.quantity), 0)::int AS quantity
  FROM products p LEFT JOIN batches b ON b.product_id = p.id
  GROUP BY p.id`;

// GET /api/dashboard - all the numbers for the dashboard page in one call.
router.get('/', async (req, res) => {
  const [totals, expiry, lowStock, byCategory, daily] = await Promise.all([
    query(`
      SELECT COUNT(*)::int AS products,
             COALESCE(SUM(quantity), 0)::int AS units,
             COALESCE(SUM(quantity * price), 0)::float AS stock_value,
             COUNT(*) FILTER (WHERE quantity <= reorder_level)::int AS low_stock
      FROM (${STOCK}) s`),
    query(`
      SELECT COUNT(*) FILTER (WHERE expiry_date < CURRENT_DATE)::int AS expired,
             COUNT(*) FILTER (WHERE expiry_date >= CURRENT_DATE
                                AND expiry_date <= CURRENT_DATE + 30)::int AS expiring_soon
      FROM batches WHERE quantity > 0`),
    query(`
      SELECT id, sku, name, unit, quantity, reorder_level
      FROM (${STOCK}) s WHERE quantity <= reorder_level
      ORDER BY quantity ASC, name LIMIT 8`),
    query(`
      SELECT COALESCE(c.name, 'Uncategorised') AS category, COALESCE(SUM(s.quantity), 0)::int AS units
      FROM (${STOCK}) s LEFT JOIN categories c ON c.id = s.category_id
      GROUP BY c.name ORDER BY units DESC`),
    query(`
      SELECT to_char(created_at, 'YYYY-MM-DD') AS day,
             COALESCE(SUM(quantity) FILTER (WHERE type = 'IN'), 0)::int AS stock_in,
             COALESCE(SUM(quantity) FILTER (WHERE type = 'OUT'), 0)::int AS stock_out
      FROM stock_movements
      WHERE created_at >= CURRENT_DATE - 13
      GROUP BY day ORDER BY day`),
  ]);

  res.json({
    ...totals.rows[0],
    ...expiry.rows[0],
    lowStock: lowStock.rows,
    byCategory: byCategory.rows,
    daily: daily.rows,
  });
});

export default router;
