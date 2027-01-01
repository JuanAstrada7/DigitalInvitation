import { Router } from 'express';
import {
  listInvitations,
  getInvitationBySlug,
  getInvitationForHost,
  createInvitation,
  createAdminInvitation,
  activateInvitation,
  expireInvitation,
  reactivateInvitation,
  archiveInvitation,
  restoreInvitation,
  purgeArchivedInvitation,
  updateOrderStatus,
  setInvitationPaymentAmount,
  updateInvitation,
} from '../controllers/invitationController.js';
import { requireAdminAuth, requireHostOrAdminAuth } from '../middleware/auth.js';
import { parseInvitationImageUploads } from '../middleware/invitationImageUpload.js';
import { publicInvitationCreationLimiter } from '../middleware/publicRateLimits.js';

const router = Router();

// Rutas públicas
router.get('/', requireAdminAuth, listInvitations);
router.get('/:slug/manage', requireHostOrAdminAuth, getInvitationForHost);
router.get('/:slug', getInvitationBySlug);
router.post(
  '/',
  publicInvitationCreationLimiter,
  parseInvitationImageUploads,
  createInvitation
); // Crea el borrador antes del pago
router.post('/admin', requireAdminAuth, parseInvitationImageUploads, createAdminInvitation);

// Rutas protegidas
router.put('/:slug', requireHostOrAdminAuth, updateInvitation);
router.patch('/:slug/activate', requireAdminAuth, activateInvitation); // Activa tras pagar
router.patch('/:slug/expire', requireAdminAuth, expireInvitation);
router.patch('/:slug/reactivate', requireAdminAuth, reactivateInvitation);
router.patch('/:slug/archive', requireAdminAuth, archiveInvitation);
router.patch('/:slug/restore', requireAdminAuth, restoreInvitation);
router.delete('/:slug', requireAdminAuth, purgeArchivedInvitation);
router.patch('/:slug/payment-amount', requireAdminAuth, setInvitationPaymentAmount);
router.patch('/:slug/order-status', requireAdminAuth, updateOrderStatus);

export default router;