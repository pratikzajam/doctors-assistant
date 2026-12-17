import 'reflect-metadata';
import { AppDataSource } from '../config/data-source';
import { env } from '../config/env';

async function revertMigration() {
  if (!env.DATABASE_URL) {
    console.error('DATABASE_URL is not set. Configure backend/.env before reverting migrations.');
    process.exit(1);
  }

  await AppDataSource.initialize();
  try {
    await AppDataSource.undoLastMigration({ transaction: 'each' });
    console.log('Reverted last migration.');
  } finally {
    await AppDataSource.destroy();
  }
}

revertMigration().catch((err) => {
  console.error('Revert failed:', err);
  process.exit(1);
});
