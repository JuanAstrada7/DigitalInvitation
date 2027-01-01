import { MercadoPagoConfig, Preference, Payment } from 'mercadopago';
import Invitation from '../models/Invitation.js';

function getMercadoPagoClient() {
  const accessToken = process.env.MP_ACCESS_TOKEN;
  if (!accessToken) {
    const error = new Error('Falta configurar MP_ACCESS_TOKEN en el servidor');
    error.status = 500;
    throw error;
  }
  return new MercadoPagoConfig({ accessToken });
}

function getClientBaseUrl(req) {
  const configured = (process.env.CLIENT_URLS || process.env.CLIENT_URL || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  if (configured.length > 0) return configured[0];
  return req.headers.origin || 'http://localhost:5173';
}

export const createPaymentPreference = async (req, res, next) => {
  try {
    const slug = req.body?.slug?.toString().toLowerCase().trim();
    if (!slug) {
      return res.status(400).json({ message: 'Slug de invitación requerido' });
    }

    const invitation = await Invitation.findOne({ slug });
    if (!invitation) {
      return res.status(404).json({ message: 'Invitación no encontrada' });
    }

    if (invitation.isPaid || invitation.status !== 'draft') {
      return res.status(409).json({
        message: 'Esta invitación ya fue pagada o no está en estado borrador',
      });
    }

    const unitPrice = Number(invitation.paymentAmount);
    if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
      return res.status(409).json({
        message: 'El importe todavía no fue acordado. Contactanos para recibir una cotización.',
      });
    }

    const client = getMercadoPagoClient();
    const preference = new Preference(client);
    const clientUrl = getClientBaseUrl(req);

    if (!invitation.paymentAmountLockedAt) {
      invitation.paymentAmountLockedAt = new Date();
      await invitation.save();
    }

    const notificationUrl = process.env.API_PUBLIC_URL
      ? `${process.env.API_PUBLIC_URL.replace(/\/$/, '')}/api/payments/webhook`
      : undefined;

    const body = {
      items: [
        {
          id: invitation.slug,
          title: `Invitación Digital: ${invitation.title || invitation.slug}`,
          quantity: 1,
          unit_price: unitPrice,
          currency_id: 'ARS',
        },
      ],
      external_reference: invitation.slug,
      back_urls: {
        success: `${clientUrl}/${encodeURIComponent(invitation.slug)}?payment=success`,
        pending: `${clientUrl}/${encodeURIComponent(invitation.slug)}?payment=pending`,
        failure: `${clientUrl}/${encodeURIComponent(invitation.slug)}?payment=failure`,
      },
      ...(clientUrl.startsWith('https://') ? { auto_return: 'approved' } : {}),
      ...(notificationUrl ? { notification_url: notificationUrl } : {}),
    };

    const result = await preference.create({ body });

    return res.json({
      id: result.id,
      initPoint: result.init_point,
      sandboxInitPoint: result.sandbox_init_point,
      paymentAmountLockedAt: invitation.paymentAmountLockedAt,
    });
  } catch (error) {
    return next(error);
  }
};

export const handleMercadoPagoWebhook = async (req, res) => {
  try {
    const type = req.body?.type || req.query?.topic;
    const paymentId = req.body?.data?.id || req.query?.['data.id'] || req.query?.id;

    if (type !== 'payment' || !paymentId) {
      return res.status(200).json({ received: true });
    }

    const client = getMercadoPagoClient();
    const paymentClient = new Payment(client);
    const payment = await paymentClient.get({ id: paymentId });

    if (payment?.status === 'approved' && payment?.external_reference) {
      const slug = payment.external_reference.toString().toLowerCase().trim();
      const invitation = await Invitation.findOne({ slug });
      const paidAmount = Number(payment.transaction_amount);
      const quotedAmount = Number(invitation?.paymentAmount);
      if (
        invitation &&
        !invitation.isPaid &&
        invitation.status === 'draft' &&
        invitation.paymentAmountLockedAt &&
        Number.isFinite(quotedAmount) &&
        quotedAmount > 0 &&
        Number.isFinite(paidAmount) &&
        Math.round((paidAmount + Number.EPSILON) * 100) ===
          Math.round((quotedAmount + Number.EPSILON) * 100) &&
        payment.currency_id === 'ARS'
      ) {
        invitation.isPaid = true;
        invitation.status = 'active';
        invitation.activatedAt = invitation.activatedAt || new Date();
        if (
          !['test', 'demo'].includes(invitation.origin) &&
          !String(invitation.slug || '').startsWith('demo-')
        ) {
          invitation.orderStatus = 'completed';
        }
        await invitation.save();
      } else if (invitation && !invitation.isPaid && invitation.status === 'draft') {
        console.error(
          `Pago aprobado no activado para ${slug}: no coincide con la cotización guardada o no se generó desde el panel.`
        );
      }
    }

    return res.status(200).json({ received: true });
  } catch (error) {
    console.error('Error en webhook de Mercado Pago:', error);
    return res.status(500).json({ message: 'Error procesando webhook' });
  }
};
