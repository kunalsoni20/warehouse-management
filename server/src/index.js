import 'dotenv/config';
import { initDb } from './db.js';
import { seedIfEmpty } from './seed.js';

// Imported after dotenv so the modules see the .env values.
const { createApp } = await import('./app.js');

const PORT = process.env.PORT || 5000;

// Start listening FIRST. On a slow free host the database setup below can take a long time,
// and a host that sees no open port may decide the service failed. Until the database is
// ready, /api/health answers at once and every other API call gets a clear "starting" message.
const app = createApp();
app.locals.ready = false;
app.listen(PORT, () => console.log(`WMS API listening on port ${PORT}`));

try {
  await initDb();
  await seedIfEmpty();
  app.locals.ready = true;
  console.log('Database ready');
} catch (err) {
  console.error('Could not prepare the database:', err);
  process.exit(1); // let the host restart the service and show the error in its logs
}
