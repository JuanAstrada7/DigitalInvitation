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

    const client = getMercadoPagoClient();
    const preference = new Preference(client);
    const clientUrl = getClientBaseUrl(req);
    const unitPrice =
      Number(invitation.price) > 0
        ? Number(invitation.price)
        : Number(process.env.DEFAULT_INVITATION_PRICE) || 15000;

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
        success: `${clientUrl}/solicitar?payment=success&slug=${encodeURIComponent(invitation.slug)}`,
        pending: `${clientUrl}/solicitar?payment=pending&slug=${encodeURIComponent(invitation.slug)}`,
        failure: `${clientUrl}/solicitar?payment=failure&slug=${encodeURIComponent(invitation.slug)}`,
      },
      ...(clientUrl.startsWith('https://') ? { auto_return: 'approved' } : {}),
      ...(notificationUrl ? { notification_url: notificationUrl } : {}),
    };

    const result = await preference.create({ body });

    return res.json({
      id: result.id,
      initPoint: result.init_point,
      sandboxInitPoint: result.sandbox_init_point,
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
      if (invitation && !invitation.isPaid) {
        invitation.isPaid = true;
        invitation.status = 'active';
        invitation.activatedAt = invitation.activatedAt || new Date();
        await invitation.save();
      }
    }

    return res.status(200).json({ received: true });
  } catch (error) {
    console.error('Error en webhook de Mercado Pago:', error);
    return res.status(500).json({ message: 'Error procesando webhook' });
  }
};
