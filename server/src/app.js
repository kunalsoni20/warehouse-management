// Builds the Express app (routes + error handling). Kept separate from index.js
// so tests can use the app without opening a network port.
import express from 'express';
import cors from 'cors';
import { requireAuth, requireRole } from './middleware/auth.js';
import authRoutes from './routes/auth.js';
import productRoutes from './routes/products.js';
import { categories, suppliers } from './routes/masters.js';
import stockRoutes from './routes/stock.js';
import dashboardRoutes from './routes/dashboard.js';
import userRoutes from './routes/users.js';
import aiRoutes from './routes/ai.js';

export function createApp() {
  const app = express();
  // Hosts such as Render put a proxy in front of the app. Trusting it lets the login
  // attempt limit see the visitor's real address instead of the proxy's address.
  if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1);
  // In production set CLIENT_URL to the frontend address so only it can call the API.
  // A slash at the end is removed, because browsers send the address without one.
  app.use(cors({ origin: process.env.CLIENT_URL ? process.env.CLIENT_URL.replace(/\/+$/, '') : true }));
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (req, res) => res.json({ ok: true }));

  // While index.js is still preparing the database (app.locals.ready is false), every other
  // API call gets a clear answer instead of hanging or failing. Tests never set the flag.
  app.use('/api', (req, res, next) => {
    if (app.locals.ready === false) {
      return res.status(503).json({ error: 'The server is starting up. Please try again in a minute.' });
    }
    next();
  });
  app.use('/api/auth', authRoutes);

  // Everything below needs a valid login token.
  app.use('/api/products', requireAuth, productRoutes);
  app.use('/api/categories', requireAuth, categories);
  app.use('/api/suppliers', requireAuth, suppliers);
  app.use('/api/stock', requireAuth, stockRoutes);
  app.use('/api/dashboard', requireAuth, dashboardRoutes);
  app.use('/api/ai', requireAuth, aiRoutes);
  app.use('/api/users', requireAuth, requireRole('admin'), userRoutes);

  app.use((req, res) => res.status(404).json({ error: 'Route not found' }));

  // Central error handler: every thrown error ends up here and becomes a JSON response.
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.status && err.status < 500) return res.status(err.status).json({ error: err.message });
    if (err.status === 503) return res.status(503).json({ error: err.message });
    // PostgreSQL error codes
    if (err.code === '23505') return res.status(409).json({ error: 'A record with this value already exists' });
    if (err.code === '23503') return res.status(400).json({ error: 'A related record was not found' });
    if (err.code === '22003') return res.status(400).json({ error: 'A number is too large' });
    if (err.code === '23514' || err.code === '22P02' || err.code === '22008') {
      return res.status(400).json({ error: 'Invalid value' });
    }
    console.error(err);
    res.status(500).json({ error: 'Something went wrong on the server' });
  });

  return app;
}
