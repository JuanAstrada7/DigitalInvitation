import { Router } from 'express';
import {
  createPaymentPreference,
  handleMercadoPagoWebhook,
} from '../controllers/paymentController.js';

const router = Router();

router.post('/create-preference', createPaymentPreference);
router.post('/webhook', handleMercadoPagoWebhook);

export default router;
