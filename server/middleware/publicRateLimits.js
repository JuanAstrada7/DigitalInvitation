import { rateLimit } from 'express-rate-limit';

export const publicInvitationCreationLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    message: 'Se alcanzó el límite de solicitudes. Intentá nuevamente más tarde.',
  },
});

export const publicRsvpLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 120,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    message:
      'Se alcanzó el límite de confirmaciones desde esta conexión. Intentá nuevamente más tarde.',
  },
});
