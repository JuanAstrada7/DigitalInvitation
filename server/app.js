import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';
import invitationRoutes from './routes/invitationRoutes.js';
import guestRoutes from './routes/guestRoutes.js';
import imageRoutes from './routes/imageRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';

export function createApp() {
  const app = express();
  const configuredOrigins = (
    process.env.CLIENT_URLS ||
    process.env.CLIENT_URL ||
    'http://localhost:5173'
  )
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (process.env.TRUST_PROXY_HOPS) {
    const trustProxyHops = Number(process.env.TRUST_PROXY_HOPS);
    if (!Number.isInteger(trustProxyHops) || trustProxyHops < 0) {
      throw new Error('TRUST_PROXY_HOPS debe ser un entero no negativo');
    }
    app.set('trust proxy', trustProxyHops);
  }

  app.disable('x-powered-by');
  app.use((req, res, next) => {
    req.requestId = randomUUID();
    res.setHeader('X-Request-Id', req.requestId);
    const startedAt = Date.now();

    res.once('finish', () => {
      console.log(
        JSON.stringify({
          level: res.statusCode >= 500 ? 'error' : 'info',
          event: 'http_request',
          requestId: req.requestId,
          method: req.method,
          path: req.path,
          status: res.statusCode,
          durationMs: Date.now() - startedAt,
        })
      );
    });

    next();
  });
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || configuredOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        const error = new Error('Origen no permitido por CORS');
        error.status = 403;
        callback(error);
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (req, res) => {
    const databaseReady = mongoose.connection.readyState === 1;
    res.status(databaseReady ? 200 : 503).json({
      ok: databaseReady,
      service: 'invitaciones-digitales-api',
    });
  });

  app.use('/api/invitations', invitationRoutes);
  app.use('/api/guests', guestRoutes);
  app.use('/api/images', imageRoutes);
  app.use('/api/payments', paymentRoutes);

  app.use((err, req, res, next) => {
    if (res.headersSent) {
      next(err);
      return;
    }

    const status =
      Number.isInteger(err.status) && err.status >= 400 && err.status < 500
        ? err.status
        : 500;
    console.error(
      JSON.stringify({
        level: 'error',
        event: 'http_request_error',
        requestId: req.requestId,
        method: req.method,
        path: req.path,
        status,
        errorName: err.name || 'Error',
      })
    );
    res.status(status).json({
      message:
        status === 500
          ? 'Error interno del servidor'
          : err.message || 'Solicitud no válida',
      requestId: req.requestId,
    });
  });

  return app;
}
