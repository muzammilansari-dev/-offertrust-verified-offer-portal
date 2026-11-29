import 'dotenv/config';
import cookieParser from 'cookie-parser';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import helmet from 'helmet';
import path from 'path';
import { env } from './src/server/config/env.js';
import { attachAuthIfPresent, csrfProtection } from './src/server/middleware/auth.js';
import { authRouter } from './src/server/routes/authRoutes.js';
import { companyRouter } from './src/server/routes/companyRoutes.js';
import { offerRouter } from './src/server/routes/offerRoutes.js';
import { publicRouter } from './src/server/routes/publicRoutes.js';
import { reportRouter } from './src/server/routes/reportRoutes.js';
import { logger } from './src/server/utils/logger.js';

async function bootstrap() {
  const app = express();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(
    helmet({
      contentSecurityPolicy: false,
      frameguard: false,
      crossOriginEmbedderPolicy: false,
    })
  );

  app.use(cookieParser());
  app.use(express.json({ limit: '512kb' }));

  // Structured API request log
  app.use('/api', (req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
      logger.info('API request', {
        method: req.method,
        path: req.originalUrl,
        status: res.statusCode,
        durationMs: Date.now() - start,
      });
    });
    next();
  });

  app.use('/api', csrfProtection);
  app.use('/api', attachAuthIfPresent);

  app.use('/api/auth', authRouter);
  app.use('/api/public', publicRouter);
  app.use('/api/offers', offerRouter);
  app.use('/api/reports', reportRouter);
  app.use('/api/companies', companyRouter);

  // Also expose /api/health directly for Cloud Run probes
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'offertrust',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Global error handler
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    logger.error('Unhandled request error', { error: message });
    if (!res.headersSent) {
      res.status(500).json({
        error: env.isProduction ? 'Internal server error.' : message,
      });
    }
  });

  if (!env.isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir, { index: false }));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  const server = app.listen(env.port, '0.0.0.0', () => {
    logger.info('OfferTrust server listening', {
      port: env.port,
      nodeEnv: env.nodeEnv,
      demoMode: env.enableDemoMode,
    });
  });

  const shutdown = (signal: string) => {
    logger.info('Received shutdown signal, closing server', { signal });
    server.close(() => {
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 8000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

bootstrap().catch((err) => {
  logger.error('Fatal server startup failure', {
    error: err instanceof Error ? err.message : String(err),
  });
  process.exit(1);
});
