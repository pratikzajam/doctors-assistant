import 'reflect-metadata';
import { AppDataSource } from './config/data-source';
import { env } from './config/env';
import { createApp } from './app';

async function bootstrap() {
  if (!env.DATABASE_URL) {
    console.warn(
      'WARNING: DATABASE_URL is not configured. Database-backed routes will fail until backend/.env is set.',
    );
  } else {
    await AppDataSource.initialize();
    console.log('Connected to PostgreSQL via TypeORM');
  }

  const app = createApp();
  app.listen(env.PORT, () => {
    console.log(`Doctor's Assistant API listening on http://localhost:${env.PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
