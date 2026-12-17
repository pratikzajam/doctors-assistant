import 'reflect-metadata';
import express from 'express';
import { AppDataSource } from './config/data-source';
import { env } from './config/env';
import { createApp } from './app';

const app: express.Express = createApp();

async function bootstrap() {
  if (!env.DATABASE_URL) {
    console.warn(
      'WARNING: DATABASE_URL is not configured. Database-backed routes will fail until backend/.env is set.',
    );
  } else {
    await AppDataSource.initialize();
    console.log('Connected to PostgreSQL via TypeORM');
  }

  app.listen(env.PORT, () => {
    console.log(`Doctor's Assistant API listening on http://localhost:${env.PORT}`);
  });
}

if (!process.env.VERCEL && env.NODE_ENV !== 'test') {
  bootstrap().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}

export default app;
