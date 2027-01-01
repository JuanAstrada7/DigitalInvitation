import { Router } from 'express';
import {
  createPaymentPreference,
  handleMercadoPagoWebhook,
} from '../controllers/paymentController.js';
import { requireAdminAuth } from '../middleware/auth.js';

const router = Router();

router.post('/create-preference', requireAdminAuth, createPaymentPreference);
router.post('/webhook', handleMercadoPagoWebhook);

export default router;
