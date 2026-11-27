import 'dotenv/config';
import { initDb } from './db.js';
import { seedIfEmpty } from './seed.js';

// Imported after dotenv so the modules see the .env values.
const { createApp } = await import('./app.js');

const PORT = process.env.PORT || 5000;

await initDb();
await seedIfEmpty();
createApp().listen(PORT, () => console.log(`WMS API running on http://localhost:${PORT}`));
