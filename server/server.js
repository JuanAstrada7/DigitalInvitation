import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import helmet from 'helmet';
import { connectDB } from './config/db.js';
import invitationRoutes from './routes/invitationRoutes.js';
import guestRoutes from './routes/guestRoutes.js';
import imageRoutes from './routes/imageRoutes.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 4000;

if (process.env.TRUST_PROXY_HOPS) {
  const trustProxyHops = Number(process.env.TRUST_PROXY_HOPS);
  if (!Number.isInteger(trustProxyHops) || trustProxyHops < 0) {
    throw new Error('TRUST_PROXY_HOPS debe ser un entero no negativo');
  }
  app.set('trust proxy', trustProxyHops);
}

// Conectar a la base de datos antes de aceptar solicitudes
await connectDB();

const configuredOrigins = (
  process.env.CLIENT_URLS ||
  process.env.CLIENT_URL ||
  'http://localhost:5173'
)
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

// Middlewares
app.disable('x-powered-by');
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

// Ruta de prueba / healthcheck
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

// Manejo centralizado de errores
app.use((err, req, res, next) => {
  console.error(err.stack);
  const status =
    Number.isInteger(err.status) && err.status >= 400 && err.status < 500
      ? err.status
      : 500;
  res.status(status).json({
    message:
      status === 500
        ? 'Error interno del servidor'
        : err.message || 'Solicitud no válida',
  });
});

const server = app.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
});

async function shutdown(signal) {
  console.log(`Recibida señal ${signal}; cerrando el servidor...`);
  server.close(async () => {
    await mongoose.disconnect();
    process.exit(0);
  });

  setTimeout(() => {
    console.error('El cierre ordenado excedió el tiempo límite');
    process.exit(1);
  }, 10_000).unref();
}

process.once('SIGTERM', () => void shutdown('SIGTERM'));
process.once('SIGINT', () => void shutdown('SIGINT'));