import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDB } from './config/db.js';
import { createApp } from './app.js';

dotenv.config();

const PORT = process.env.PORT || 4000;

// Conectar a la base de datos antes de aceptar solicitudes
await connectDB();

const app = createApp();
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