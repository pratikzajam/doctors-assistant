import 'reflect-metadata';
import { AppDataSource } from '../config/data-source';
import { env } from '../config/env';

async function runMigrations() {
  if (!env.DATABASE_URL) {
    console.error('DATABASE_URL is not set. Configure backend/.env before running migrations.');
    process.exit(1);
  }

  await AppDataSource.initialize();
  try {
    const executed = await AppDataSource.runMigrations({ transaction: 'each' });
    console.log(
      executed.length > 0
        ? `Executed ${executed.length} migration(s): ${executed.map((m) => m.name).join(', ')}`
        : 'Database schema is already up to date.',
    );
  } finally {
    await AppDataSource.destroy();
  }
}

runMigrations().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
