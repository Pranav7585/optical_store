import path from 'node:path';
import { NetlifyDB, applyMigrations } from '@netlify/database-dev';

const projectRoot = process.cwd();
const dbDirectory = path.join(projectRoot, '.netlify', 'db');
const migrationsDirectory = path.join(projectRoot, 'netlify', 'database', 'migrations');

const db = new NetlifyDB({ directory: dbDirectory });
try {
  await db.start();
  const applied = await applyMigrations(db, migrationsDirectory);
  if (applied.length === 0) {
    console.log('Local Netlify Database is already up to date.');
  } else {
    console.log('Applied migrations to local Netlify Database:', applied.join(', '));
  }
} finally {
  await db.stop();
}
