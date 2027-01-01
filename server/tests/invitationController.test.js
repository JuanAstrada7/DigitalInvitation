import assert from 'node:assert/strict';
import test from 'node:test';
import Invitation from '../models/Invitation.js';
import Guest from '../models/Guest.js';
import {
  archiveInvitation,
  activateInvitation,
  expireInvitation,
  getInvitationBySlug,
  getInvitationForHost,
  listInvitations,
  purgeArchivedInvitation,
  restoreInvitation,
  reactivateInvitation,
  updateOrderStatus,
  setInvitationPaymentAmount,
  updateInvitation,
  normalizeInvitationSlug,
  validateInvitationSlug,
} from '../controllers/invitationController.js';
import {
  createGuestRsvp,
  exportGuestsCsv,
} from '../controllers/guestController.js';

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

async function withFindOne(invitation, callback) {
  const originalFindOne = Invitation.findOne;
  Invitation.findOne = async () => invitation;
  try {
    await callback();
  } finally {
    Invitation.findOne = originalFindOne;
  }
}

test('only draft invitations can be archived and archived drafts can be restored', async (t) => {
  await t.test('archives a draft', async () => {
    const invitation = {
      status: 'draft',
      save: async () => {},
    };

    await withFindOne(invitation, async () => {
      const response = createResponse();
      await archiveInvitation({ params: { slug: ' TEST-DRAFT ' } }, response);

      assert.equal(response.statusCode, 200);
      assert.equal(invitation.status, 'archived');
    });
  });

  await t.test('does not archive an active invitation', async () => {
    let saved = false;
    const invitation = {
      status: 'active',
      save: async () => {
        saved = true;
      },
    };

    await withFindOne(invitation, async () => {
      const response = createResponse();
      await archiveInvitation({ params: { slug: 'active-event' } }, response);

      assert.equal(response.statusCode, 409);
      assert.equal(saved, false);
      assert.equal(invitation.status, 'active');
    });
  });

  await t.test('restores an archived invitation as an unpaid draft', async () => {
    const invitation = {
      status: 'archived',
      isPaid: false,
      save: async () => {},
    };

    await withFindOne(invitation, async () => {
      const response = createResponse();
      await restoreInvitation({ params: { slug: 'archived-event' } }, response);

      assert.equal(response.statusCode, 200);
      assert.equal(invitation.status, 'draft');
      assert.equal(invitation.isPaid, false);
    });
  });

  await t.test('does not restore a paid invitation', async () => {
    let saved = false;
    const invitation = {
      status: 'archived',
      isPaid: true,
      origin: 'web-request',
      save: async () => {
        saved = true;
      },
    };

    await withFindOne(invitation, async () => {
      const response = createResponse();
      await restoreInvitation({ params: { slug: 'paid-event' } }, response);

      assert.equal(response.statusCode, 409);
      assert.equal(saved, false);
      assert.equal(invitation.status, 'archived');
    });
  });

  await t.test('does not restore a catalog demo', async () => {
    let saved = false;
    const invitation = {
      status: 'archived',
      isPaid: false,
      origin: 'demo',
      save: async () => {
        saved = true;
      },
    };

    await withFindOne(invitation, async () => {
      const response = createResponse();
      await restoreInvitation({ params: { slug: 'demo-event' } }, response);

      assert.equal(response.statusCode, 409);
      assert.equal(saved, false);
      assert.equal(invitation.status, 'archived');
    });
  });
});

test('listing all invitations hides archived records and supports legacy unclassified records', async () => {
  const originalFind = Invitation.find;
  const originalCountDocuments = Invitation.countDocuments;
  let capturedFilter;
  let capturedSkip;
  let capturedLimit;
  Invitation.find = (filter) => {
    capturedFilter = filter;
    return {
      sort() {
        return this;
      },
      skip(value) {
        capturedSkip = value;
        return this;
      },
      limit(value) {
        capturedLimit = value;
        return this;
      },
      async lean() {
        return [];
      },
    };
  };
  Invitation.countDocuments = async () => 22;

  try {
    const response = createResponse();
    await listInvitations(
      {
        query: {
          status: 'all',
          origin: 'unclassified',
          orderStatus: 'unclassified',
          page: '3',
          pageSize: '10',
        },
      },
      response
    );

    assert.deepEqual(capturedFilter, {
      status: { $nin: ['archived', 'purging'] },
      $and: [
        {
          $or: [
            { origin: 'unclassified' },
            { origin: { $exists: false } },
          ],
        },
        {
          $or: [
            { orderStatus: 'unclassified' },
            { orderStatus: { $exists: false } },
          ],
        },
      ],
    });
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.body, {
      items: [],
      page: 3,
      pageSize: 10,
      total: 22,
    });
    assert.equal(capturedSkip, 20);
    assert.equal(capturedLimit, 10);
  } finally {
    Invitation.find = originalFind;
    Invitation.countDocuments = originalCountDocuments;
  }
});

test('archived invitations are no longer available publicly', async () => {
  const originalFindOne = Invitation.findOne;
  Invitation.findOne = () => ({
    select: async () => ({ status: 'archived' }),
  });

  try {
    const response = createResponse();
    await getInvitationBySlug(
      { params: { slug: 'archived-event' } },
      response
    );

    assert.equal(response.statusCode, 410);
    assert.equal(response.body.status, 'archived');
  } finally {
    Invitation.findOne = originalFindOne;
  }
});

test('normalizes and validates public invitation slugs', () => {
  assert.equal(normalizeInvitationSlug('  Mi Evento & Fiesta!  '), 'mi-evento-fiesta');
  assert.equal(normalizeInvitationSlug('demo-boda'), 'demo-boda');
  assert.equal(validateInvitationSlug('mi-evento-2026'), true);
  assert.equal(validateInvitationSlug('panel'), false);
  assert.equal(validateInvitationSlug('ab'), false);
  assert.equal(validateInvitationSlug('bad slug'), false);
});

test('activation returns the real public route', async () => {
  const originalFindOne = Invitation.findOne;
  const invitation = {
    slug: 'sample-event',
    status: 'draft',
    isPaid: false,
    origin: 'web-request',
    orderStatus: 'awaiting_payment',
    save: async () => {},
  };
  Invitation.findOne = async () => invitation;

  try {
    const response = createResponse();
    await activateInvitation(
      { params: { slug: 'sample-event' } },
      response
    );

    assert.equal(response.statusCode, 200);
    assert.equal(invitation.status, 'active');
    assert.equal(invitation.isPaid, true);
    assert.equal(invitation.orderStatus, 'completed');
    assert.equal(response.body.publicUrl, '/sample-event');
  } finally {
    Invitation.findOne = originalFindOne;
  }
});

test('public invitation responses expose only fields needed by the invitation page', async () => {
  const originalFindOne = Invitation.findOne;
  const invitation = {
    slug: 'public-event',
    status: 'active',
    templateId: 'Vintage',
    paymentAmount: 28500,
    origin: 'web-request',
    orderStatus: 'completed',
    isPaid: true,
    hostContact: {
      name: 'Private Host',
      whatsapp: '123456789',
      email: 'host@example.com',
    },
    hostToken: 'secret-token',
    productionNotes: { musicReference: 'private note' },
    eventData: {
      eventType: 'wedding',
      title: 'Public event',
      hosts: ['Host One'],
      eventDate: '2027-01-01T00:00:00.000Z',
      dressCode: 'Formal',
      musicUrl: 'https://example.com/song.mp3',
      coverImage: '/api/images/cover',
      cardBackgroundImage: '/assets/demos/cumple/card-background.webp',
      galleryImages: ['/api/images/gallery'],
      welcomeMessage: 'Welcome',
      cardPrice: 100,
    },
    locations: { ceremony: { address: 'Public address' } },
    giftRegistry: { enabled: true, alias: 'public-alias' },
  };
  let selectedFields;
  Invitation.findOne = () => ({
    select: async (fields) => {
      selectedFields = fields;
      return invitation;
    },
  });

  try {
    const response = createResponse();
    await getInvitationBySlug(
      { params: { slug: 'public-event' } },
      response
    );

    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.body, {
      slug: 'public-event',
      status: 'active',
      templateId: 'Vintage',
      paymentAmount: 28500,
      eventData: {
        eventType: 'wedding',
        title: 'Public event',
        hosts: ['Host One'],
        eventDate: '2027-01-01T00:00:00.000Z',
        dressCode: 'Formal',
        musicUrl: 'https://example.com/song.mp3',
        coverImage: '/api/images/cover',
        cardBackgroundImage: '/assets/demos/cumple/card-background.webp',
        galleryImages: ['/api/images/gallery'],
        welcomeMessage: 'Welcome',
        cardPrice: 100,
      },
      locations: { ceremony: { address: 'Public address' } },
      giftRegistry: { enabled: true, alias: 'public-alias' },
    });
    assert.doesNotMatch(selectedFields, /hostContact|hostToken|orderStatus|isPaid|productionNotes/);
    assert.match(selectedFields, /eventData\.cardPrice/);
    assert.match(selectedFields, /paymentAmount/);
  } finally {
    Invitation.findOne = originalFindOne;
  }
});

test('admins can save a positive agreed payment amount on an unpaid draft', async () => {
  let saved = false;
  const invitation = {
    slug: 'quoted-event',
    status: 'draft',
    origin: 'web-request',
    isPaid: false,
    save: async () => {
      saved = true;
    },
  };

  await withFindOne(invitation, async () => {
    const response = createResponse();
    await setInvitationPaymentAmount(
      { params: { slug: 'QUOTED-EVENT' }, body: { paymentAmount: 28500 } },
      response
    );

    assert.equal(response.statusCode, 200);
    assert.equal(saved, true);
    assert.equal(invitation.paymentAmount, 28500);
    assert.equal(invitation.orderStatus, 'awaiting_payment');
  });
});

test('agreed payment amount cannot be changed after a payment preference was generated', async () => {
  let saved = false;
  const invitation = {
    slug: 'locked-event',
    status: 'draft',
    origin: 'web-request',
    isPaid: false,
    paymentAmount: 28500,
    paymentAmountLockedAt: new Date(),
    save: async () => {
      saved = true;
    },
  };

  await withFindOne(invitation, async () => {
    const response = createResponse();
    await setInvitationPaymentAmount(
      { params: { slug: 'locked-event' }, body: { paymentAmount: 30000 } },
      response
    );

    assert.equal(response.statusCode, 409);
    assert.equal(saved, false);
    assert.equal(invitation.paymentAmount, 28500);
  });
});

test('finalizing disables public access while preserving authorized host access', async () => {
  const originalFindOne = Invitation.findOne;
  const invitation = {
    slug: 'client-event',
    status: 'active',
    isPaid: false,
    origin: 'manual-client',
    orderStatus: 'in_progress',
    hostToken: 'secret-token',
    save: async () => {},
    toObject() {
      return {
        slug: this.slug,
        status: this.status,
        hostToken: this.hostToken,
      };
    },
  };
  Invitation.findOne = async () => invitation;

  try {
    const expireResponse = createResponse();
    await expireInvitation(
      { params: { slug: 'client-event' } },
      expireResponse
    );
    assert.equal(expireResponse.statusCode, 200);
    assert.equal(invitation.status, 'expired');
    assert.equal(invitation.orderStatus, 'in_progress');

    const publicResponse = createResponse();
    Invitation.findOne = () => ({
      select: async () => invitation,
    });
    await getInvitationBySlug(
      { params: { slug: 'client-event' } },
      publicResponse
    );
    assert.equal(publicResponse.statusCode, 410);

    Invitation.findOne = async () => invitation;
    const hostResponse = createResponse();
    await getInvitationForHost(
      {
        params: { slug: 'client-event' },
        invitation,
        isAdmin: false,
      },
      hostResponse
    );
    assert.equal(hostResponse.statusCode, 200);
    assert.equal(hostResponse.body.status, 'expired');
    assert.equal('hostToken' in hostResponse.body, false);

    const reactivateResponse = createResponse();
    await reactivateInvitation(
      { params: { slug: 'client-event' } },
      reactivateResponse
    );
    assert.equal(reactivateResponse.statusCode, 200);
    assert.equal(invitation.status, 'active');
    assert.equal(invitation.isPaid, false);
    assert.equal(invitation.orderStatus, 'in_progress');
  } finally {
    Invitation.findOne = originalFindOne;
  }
});

test('permanently deletes only archived, unpaid invitations without guests', async (t) => {
  const originalFindOne = Invitation.findOne;
  const originalGuestCountDocuments = Guest.countDocuments;
  const originalFindOneAndUpdate = Invitation.findOneAndUpdate;
  const originalDeleteOne = Invitation.deleteOne;

  try {
    await t.test('rejects active invitations', async () => {
      Invitation.findOne = async () => ({
        _id: 'active-id',
        slug: 'client-event',
        status: 'active',
        origin: 'web-request',
        isPaid: true,
        eventData: {},
      });
      Guest.countDocuments = async () => {
        throw new Error('Should reject before checking guests');
      };

      const response = createResponse();
      await purgeArchivedInvitation(
        { params: { slug: 'client-event' } },
        response
      );

      assert.equal(response.statusCode, 409);
      assert.match(response.body.message, /borradores archivados/);
    });

    await t.test('protects catalog demos even if they are archived', async () => {
      Invitation.findOne = async () => ({
        _id: 'demo-id',
        slug: 'demo-vintage-boda',
        status: 'archived',
        origin: 'demo',
        isPaid: true,
        eventData: {},
      });

      const response = createResponse();
      await purgeArchivedInvitation(
        { params: { slug: 'demo-vintage-boda' } },
        response
      );

      assert.equal(response.statusCode, 409);
    });

    await t.test('blocks deletion when RSVP records exist', async () => {
      let deleteCalled = false;
      Invitation.findOne = async () => ({
        _id: 'archived-id',
        status: 'archived',
        origin: 'test',
        isPaid: false,
        eventData: {},
      });
      Guest.countDocuments = async () => 1;
      Invitation.findOneAndUpdate = async () => {
        throw new Error('Should not claim an invitation with guests');
      };
      Invitation.deleteOne = async () => {
        deleteCalled = true;
        return { deletedCount: 1 };
      };

      const response = createResponse();
      await purgeArchivedInvitation(
        { params: { slug: 'archived-test' } },
        response
      );

      assert.equal(response.statusCode, 409);
      assert.match(response.body.message, /confirmaciones de invitados/);
      assert.equal(deleteCalled, false);
    });

    await t.test('removes an archived test with no RSVP records', async () => {
      const invitation = {
        _id: 'archived-test-id',
        status: 'archived',
        origin: 'test',
        isPaid: false,
        eventData: {},
      };
      let deleted = false;
      Invitation.findOne = async () => invitation;
      Guest.countDocuments = async () => 0;
      Invitation.findOneAndUpdate = async () => {
        invitation.status = 'purging';
        return invitation;
      };
      Invitation.deleteOne = async (filter) => {
        assert.equal(filter.status, 'purging');
        deleted = true;
        return { deletedCount: 1 };
      };

      const response = createResponse();
      await purgeArchivedInvitation(
        { params: { slug: 'archived-test' } },
        response
      );

      assert.equal(response.statusCode, 200);
      assert.equal(deleted, true);
    });
  } finally {
    Invitation.findOne = originalFindOne;
    Guest.countDocuments = originalGuestCountDocuments;
    Invitation.findOneAndUpdate = originalFindOneAndUpdate;
    Invitation.deleteOne = originalDeleteOne;
  }
});

test('completes follow-up only after activation', async () => {
  const originalFindOne = Invitation.findOne;
  const invitation = {
    slug: 'sample',
    status: 'draft',
    orderStatus: 'demo_sent',
    save: async () => {},
  };
  Invitation.findOne = async () => invitation;

  try {
    const blockedResponse = createResponse();
    await updateOrderStatus(
      {
        params: { slug: 'sample' },
        body: { orderStatus: 'completed' },
      },
      blockedResponse
    );
    assert.equal(blockedResponse.statusCode, 409);
    assert.equal(invitation.orderStatus, 'demo_sent');

    invitation.status = 'active';
    const successResponse = createResponse();
    await updateOrderStatus(
      {
        params: { slug: 'sample' },
        body: { orderStatus: 'completed' },
      },
      successResponse
    );
    assert.equal(successResponse.statusCode, 200);
    assert.equal(invitation.orderStatus, 'completed');
  } finally {
    Invitation.findOne = originalFindOne;
  }
});

test('prevents generic updates from bypassing invitation lifecycle actions', async () => {
  const invitation = {
    status: 'active',
    isPaid: true,
    save: async () => {
      throw new Error('Should reject before saving');
    },
  };
  const response = createResponse();

  await updateInvitation(
    {
      params: { slug: 'client-event' },
      invitation,
      isAdmin: true,
      body: { status: 'archived', isPaid: false },
    },
    response
  );

  assert.equal(response.statusCode, 400);
  assert.equal(invitation.status, 'active');
  assert.equal(invitation.isPaid, true);
});

test('finalized invitations reject new RSVPs with a clear message', async () => {
  const originalFindOne = Invitation.findOne;
  const originalGuestCreate = Guest.create;
  Invitation.findOne = async () => ({
    slug: 'finished-event',
    status: 'expired',
  });
  Guest.create = async () => {
    throw new Error('Should not create a guest RSVP');
  };

  try {
    const response = createResponse();
    await createGuestRsvp(
      {
        body: {
          slug: 'finished-event',
          fullName: 'Invitado de prueba',
          attending: true,
        },
      },
      response
    );

    assert.equal(response.statusCode, 410);
    assert.match(response.body.message, /fue finalizada/);
  } finally {
    Invitation.findOne = originalFindOne;
    Guest.create = originalGuestCreate;
  }
});

test('duplicate RSVPs are rejected within ten minutes', async () => {
  const originalInvitationFindOne = Invitation.findOne;
  const originalGuestFindOne = Guest.findOne;
  const originalGuestCreate = Guest.create;
  Invitation.findOne = async () => ({
    _id: 'active-id',
    slug: 'active-event',
    status: 'active',
  });
  Guest.findOne = async () => ({ _id: 'existing-rsvp' });
  Guest.create = async () => {
    throw new Error('Duplicate RSVP should not be persisted');
  };

  try {
    const response = createResponse();
    await createGuestRsvp(
      {
        body: {
          slug: 'active-event',
          fullName: 'Invitado repetido',
          attending: true,
          companions: 1,
        },
      },
      response
    );

    assert.equal(response.statusCode, 409);
    assert.match(response.body.message, /Ya registramos/);
  } finally {
    Invitation.findOne = originalInvitationFindOne;
    Guest.findOne = originalGuestFindOne;
    Guest.create = originalGuestCreate;
  }
});

test('public RSVP validation rejects invalid types and attendee counts', async (t) => {
  const originalFindOne = Invitation.findOne;
  const originalGuestCreate = Guest.create;
  Invitation.findOne = async () => ({
    _id: 'active-id',
    slug: 'active-event',
    status: 'active',
  });
  Guest.create = async () => {
    throw new Error('Invalid RSVP should be rejected before persistence');
  };

  try {
    await t.test('rejects attendee counts above the form limit', async () => {
      const response = createResponse();
      await createGuestRsvp(
        {
          body: {
            slug: 'active-event',
            fullName: 'Guest',
            attending: true,
            companions: 10,
          },
        },
        response
      );

      assert.equal(response.statusCode, 400);
      assert.match(response.body.message, /hasta 10 personas/);
    });

    await t.test('rejects non-string optional text', async () => {
      const response = createResponse();
      await createGuestRsvp(
        {
          body: {
            slug: 'active-event',
            fullName: 'Guest',
            attending: true,
            dietaryRestrictions: { unexpected: true },
          },
        },
        response
      );

      assert.equal(response.statusCode, 400);
      assert.match(response.body.message, /campos opcionales/);
    });
  } finally {
    Invitation.findOne = originalFindOne;
    Guest.create = originalGuestCreate;
  }
});

test('CSV exports neutralize formula-like guest fields', async () => {
  const originalGuestFind = Guest.find;
  Guest.find = () => ({
    sort: async () => [
      {
        fullName: '=1+1',
        attending: true,
        companions: 0,
        dietaryRestrictions: '',
        cardPayment: { status: 'pending', amountPaid: 0, notes: '' },
        songRequest: '',
        message: '',
      },
    ],
  });

  const response = {
    headers: {},
    statusCode: 200,
    setHeader(name, value) {
      this.headers[name] = value;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    send(body) {
      this.body = body;
      return this;
    },
  };

  try {
    await exportGuestsCsv(
      {
        params: { slug: 'csv-event' },
        invitation: { _id: 'invitation-id', slug: 'csv-event' },
      },
      response
    );

    assert.equal(response.statusCode, 200);
    assert.ok(response.body.includes("\"'=1+1\""));
  } finally {
    Guest.find = originalGuestFind;
  }
});
