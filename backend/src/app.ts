import 'reflect-metadata';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { AppDataSource } from './config/data-source';
import { env } from './config/env';
import authRoutes from './modules/auth/auth.routes';
import patientsRoutes from './modules/patients/patients.routes';
import consultationsRoutes from './modules/consultations/consultations.routes';
import documentsRoutes from './modules/documents/documents.routes';
import observationsRoutes from './modules/observations/observations.routes';
import aiRoutes from './modules/ai/ai.routes';
import dashboardRoutes from './modules/dashboard/dashboard.routes';
import { errorHandler, notFoundHandler } from './middleware/error.middleware';

let dbInitPromise: Promise<void> | null = null;

async function ensureDbConnection(): Promise<void> {
  if (AppDataSource.isInitialized || !env.DATABASE_URL) {
    return;
  }

  if (!dbInitPromise) {
    dbInitPromise = AppDataSource.initialize()
      .then(() => {
        console.log('Connected to PostgreSQL via TypeORM');
      })
      .catch((err) => {
        dbInitPromise = null;
        throw err;
      });
  }

  await dbInitPromise;
}

export function createApp() {
  const app = express();
  const corsOrigins = env.CORS_ORIGIN.split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.use(helmet());
  app.use(
    cors({
      origin: corsOrigins.includes('*') ? true : corsOrigins,
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  if (env.NODE_ENV !== 'test') {
    app.use(morgan('dev'));
  }

  app.get('/api/health', (_req, res) => {
    res.status(200).json({
      success: true,
      data: {
        status: 'ok',
        service: "Doctor's Assistant API",
        timestamp: new Date().toISOString(),
      },
    });
  });

  if (process.env.VERCEL && env.NODE_ENV !== 'test') {
    app.use('/api', async (req, _res, next) => {
      if (req.path === '/health') {
        next();
        return;
      }

      try {
        await ensureDbConnection();
        next();
      } catch (err) {
        next(err);
      }
    });
  }

  app.use('/api/auth', authRoutes);
  app.use('/api/patients', patientsRoutes);
  app.use('/api/consultations', consultationsRoutes);
  app.use('/api/documents', documentsRoutes);
  app.use('/api/observations', observationsRoutes);
  app.use('/api/ai', aiRoutes);
  app.use('/api/dashboard', dashboardRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

const app: express.Express = createApp();
export default app;
