import assert from 'node:assert/strict';
import { once } from 'node:events';
import express from 'express';
import test from 'node:test';
import {
  publicInvitationCreationLimiter,
  publicRsvpLimiter,
} from '../middleware/publicRateLimits.js';

async function assertRateLimit(limiter, allowedRequests, expectedMessage) {
  const app = express();
  app.post('/limited', limiter, (_req, res) => res.sendStatus(204));
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();

  try {
    for (let requestNumber = 0; requestNumber <= allowedRequests; requestNumber += 1) {
      const response = await fetch(`http://127.0.0.1:${port}/limited`, {
        method: 'POST',
      });

      if (requestNumber < allowedRequests) {
        assert.equal(response.status, 204);
      } else {
        assert.equal(response.status, 429);
        const body = await response.json();
        assert.equal(body.message, expectedMessage);
      }
    }
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

test('public invitation creation is limited to five requests per hour', async () => {
  await assertRateLimit(
    publicInvitationCreationLimiter,
    5,
    'Se alcanzó el límite de solicitudes. Intentá nuevamente más tarde.'
  );
});

test('public RSVPs are limited to 120 requests per ten minutes', async () => {
  await assertRateLimit(
    publicRsvpLimiter,
    120,
    'Se alcanzó el límite de confirmaciones desde esta conexión. Intentá nuevamente más tarde.'
  );
});
