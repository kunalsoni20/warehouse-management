// User management - admin only (the router is mounted behind requireRole('admin')).
import { Router } from 'express';
import { query } from '../db.js';
import { httpError } from '../utils.js';

const router = Router();
const ROLES = ['admin', 'manager', 'staff'];

router.get('/', async (req, res) => {
  const { rows } = await query('SELECT id, name, email, role, created_at FROM users ORDER BY id');
  res.json(rows);
});

router.put('/:id/role', async (req, res) => {
  const id = Number(req.params.id);
  if (!ROLES.includes(req.body.role)) throw httpError(400, 'Role must be admin, manager or staff');
  if (id === req.user.id) throw httpError(400, 'You cannot change your own role');
  const { rows } = await query('UPDATE users SET role = $1 WHERE id = $2 RETURNING id, name, email, role', [
    req.body.role, id,
  ]);
  if (!rows[0]) throw httpError(404, 'User not found');
  res.json(rows[0]);
});

router.delete('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (id === req.user.id) throw httpError(400, 'You cannot delete your own account');
  const { rows } = await query('DELETE FROM users WHERE id = $1 RETURNING id', [id]);
  if (!rows[0]) throw httpError(404, 'User not found');
  res.json({ ok: true });
});

export default router;
