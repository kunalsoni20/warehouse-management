import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { query } from '../db.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { httpError } from '../utils.js';

const router = Router();

// Slows down password guessing: after too many FAILED attempts from one address,
// login and register are blocked for 15 minutes. Successful logins are not counted.
const attemptLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.LOGIN_ATTEMPT_LIMIT) || 20,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many attempts. Please try again in a few minutes.' },
});

// POST /api/auth/register - new accounts always start as "staff".
router.post('/register', attemptLimit, async (req, res) => {
  const name = String(req.body.name || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  if (!name || !/^\S+@\S+\.\S+$/.test(email)) throw httpError(400, 'Name and a valid email are required');
  if (password.length < 6) throw httpError(400, 'Password must be at least 6 characters');

  const hash = await bcrypt.hash(password, 10);
  const { rows } = await query(
    `INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3)
     RETURNING id, name, email, role`,
    [name, email, hash]
  );
  res.status(201).json({ token: signToken(rows[0]), user: rows[0] });
});

// POST /api/auth/login
router.post('/login', attemptLimit, async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const { rows } = await query('SELECT * FROM users WHERE email = $1', [email]);
  const user = rows[0];
  // Same message for wrong email and wrong password, so attackers cannot learn which emails exist.
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    throw httpError(401, 'Wrong email or password');
  }
  const safeUser = { id: user.id, name: user.name, email: user.email, role: user.role };
  res.json({ token: signToken(safeUser), user: safeUser });
});

// GET /api/auth/me - who is logged in (reads the role fresh from the database).
router.get('/me', requireAuth, async (req, res) => {
  const { rows } = await query('SELECT id, name, email, role FROM users WHERE id = $1', [req.user.id]);
  if (!rows[0]) throw httpError(401, 'Account no longer exists');
  res.json(rows[0]);
});

export default router;
