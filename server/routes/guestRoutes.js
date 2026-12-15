import { Router } from 'express';
import {
  createGuestRsvp,
  getGuestsByInvitationSlug,
  updateGuestPayment,
  exportGuestsCsv,
} from '../controllers/guestController.js';
import { requireHostOrAdminAuth } from '../middleware/auth.js';
import { publicRsvpLimiter } from '../middleware/publicRateLimits.js';

const router = Router();

// Confirmación pública del invitado (solo si la invitación está activa)
router.post('/', publicRsvpLimiter, createGuestRsvp);

// Panel protegido; acepta encabezados de autorización y query token legado.
router.get('/:slug/export', requireHostOrAdminAuth, exportGuestsCsv);
router.patch('/:slug/:guestId/payment', requireHostOrAdminAuth, updateGuestPayment);
router.get('/:slug', requireHostOrAdminAuth, getGuestsByInvitationSlug);

export default router;