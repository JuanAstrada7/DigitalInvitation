import assert from 'node:assert/strict';
import test from 'node:test';
import { Payment, Preference } from 'mercadopago';
import Invitation from '../models/Invitation.js';
import {
  createPaymentPreference,
  handleMercadoPagoWebhook,
} from '../controllers/paymentController.js';

function createResponse() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

async function withInvitation(invitation, callback) {
  const originalFindOne = Invitation.findOne;
  Invitation.findOne = async () => invitation;
  try {
    await callback();
  } finally {
    Invitation.findOne = originalFindOne;
  }
}

test('payment preferences require a saved agreed amount', async () => {
  await withInvitation(
    { slug: 'unquoted-event', status: 'draft', isPaid: false, paymentAmount: null },
    async () => {
      const response = createResponse();
      await createPaymentPreference(
        { body: { slug: 'unquoted-event' }, headers: {} },
        response,
        (error) => {
          throw error;
        }
      );

      assert.equal(response.statusCode, 409);
      assert.match(response.body.message, /importe todavía no fue acordado/);
    }
  );
});

test('payment preferences use and lock the stored agreed amount', async () => {
  const invitation = {
    slug: 'quoted-event',
    status: 'draft',
    isPaid: false,
    paymentAmount: 28500,
    save: async () => {},
  };
  const originalCreate = Preference.prototype.create;
  const previousAccessToken = process.env.MP_ACCESS_TOKEN;
  const previousClientUrl = process.env.CLIENT_URL;
  let preferenceBody;
  Preference.prototype.create = async ({ body }) => {
    preferenceBody = body;
    return {
      id: 'preference-id',
      init_point: 'https://mercadopago.example/checkout',
      sandbox_init_point: 'https://mercadopago.example/sandbox',
    };
  };
  process.env.MP_ACCESS_TOKEN = 'test-access-token';
  process.env.CLIENT_URL = 'https://client.example';

  try {
    await withInvitation(invitation, async () => {
      const response = createResponse();
      await createPaymentPreference(
        { body: { slug: 'quoted-event' }, headers: {} },
        response,
        (error) => {
          throw error;
        }
      );

      assert.equal(response.statusCode, 200);
      assert.equal(preferenceBody.items[0].unit_price, 28500);
      assert.equal(preferenceBody.items[0].currency_id, 'ARS');
      assert.equal(
        preferenceBody.back_urls.success,
        'https://client.example/quoted-event?payment=success'
      );
      assert.ok(invitation.paymentAmountLockedAt instanceof Date);
    });
  } finally {
    Preference.prototype.create = originalCreate;
    if (previousAccessToken === undefined) {
      delete process.env.MP_ACCESS_TOKEN;
    } else {
      process.env.MP_ACCESS_TOKEN = previousAccessToken;
    }
    if (previousClientUrl === undefined) {
      delete process.env.CLIENT_URL;
    } else {
      process.env.CLIENT_URL = previousClientUrl;
    }
  }
});

test('webhooks activate the invitation only when approved amount matches its quote', async () => {
  const invitation = {
    slug: 'quoted-event',
    status: 'draft',
    isPaid: false,
    origin: 'web-request',
    orderStatus: 'awaiting_payment',
    paymentAmount: 28500,
    paymentAmountLockedAt: new Date(),
    save: async () => {},
  };
  const originalGet = Payment.prototype.get;
  const originalConsoleError = console.error;
  const previousAccessToken = process.env.MP_ACCESS_TOKEN;
  let loggedMismatch = '';
  let payment = {
    status: 'approved',
    external_reference: 'quoted-event',
    transaction_amount: 28000,
    currency_id: 'ARS',
  };
  Payment.prototype.get = async () => payment;
  console.error = (...args) => {
    loggedMismatch = args.join(' ');
  };
  process.env.MP_ACCESS_TOKEN = 'test-access-token';

  try {
    await withInvitation(invitation, async () => {
      const mismatchResponse = createResponse();
      await handleMercadoPagoWebhook(
        { body: { type: 'payment', data: { id: 'payment-id' } }, query: {} },
        mismatchResponse
      );
      assert.equal(mismatchResponse.statusCode, 200);
      assert.equal(invitation.isPaid, false);
      assert.equal(invitation.status, 'draft');
      assert.match(loggedMismatch, /no coincide con la cotización guardada/);

      payment = { ...payment, transaction_amount: 28500 };
      const approvedResponse = createResponse();
      await handleMercadoPagoWebhook(
        { body: { type: 'payment', data: { id: 'payment-id' } }, query: {} },
        approvedResponse
      );
      assert.equal(approvedResponse.statusCode, 200);
      assert.equal(invitation.isPaid, true);
      assert.equal(invitation.status, 'active');
      assert.equal(invitation.orderStatus, 'completed');
    });
  } finally {
    Payment.prototype.get = originalGet;
    console.error = originalConsoleError;
    if (previousAccessToken === undefined) {
      delete process.env.MP_ACCESS_TOKEN;
    } else {
      process.env.MP_ACCESS_TOKEN = previousAccessToken;
    }
  }
});
