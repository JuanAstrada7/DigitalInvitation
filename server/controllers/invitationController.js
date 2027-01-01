import Invitation from '../models/Invitation.js';
import Guest from '../models/Guest.js';
import {
  deleteInvitationImage,
  storeInvitationImage,
} from '../services/invitationImageStorage.js';

const RESERVED_SLUGS = new Set([
  'api',
  'dashboard',
  'panel',
  'solicitar',
]);

export function normalizeInvitationSlug(rawSlug) {
  return String(rawSlug || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/g, '');
}

export function validateInvitationSlug(slug) {
  if (slug.length < 3 || slug.length > 60) return false;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return false;
  return !RESERVED_SLUGS.has(slug);
}

function getInvitationPayload(req) {
  let payload = req.body;
  try {
    if (req.is('multipart/form-data')) {
      payload = JSON.parse(req.body.payload || '');
    }
  } catch {
    const error = new Error('No se pudieron leer los datos del formulario.');
    error.status = 400;
    throw error;
  }

  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    const error = new Error('Los datos de la invitación no son válidos.');
    error.status = 400;
    throw error;
  }

  return payload;
}

function isDemoInvitation(invitation) {
  return (
    invitation.origin === 'demo' ||
    String(invitation.slug || '').startsWith('demo-')
  );
}

// Obtener una invitación por su slug (oculta hostToken y notas internas al público)
export const getInvitationBySlug = async (req, res) => {
  const slug = req.params.slug.toLowerCase().trim();
  const invitation = await Invitation.findOne({ slug }).select(
    'slug status templateId paymentAmount eventData.eventType eventData.title eventData.hosts eventData.eventDate eventData.dressCode eventData.musicUrl eventData.coverImage eventData.cardBackgroundImage eventData.galleryImages eventData.welcomeMessage eventData.cardPrice locations giftRegistry'
  );

  if (!invitation) {
    return res.status(404).json({ message: 'Invitación no encontrada' });
  }

  if (
    invitation.status === 'expired' ||
    invitation.status === 'archived' ||
    invitation.status === 'purging'
  ) {
    return res.status(410).json({
      message:
        invitation.status === 'purging'
          ? 'Esta invitación está en proceso de eliminación'
          : invitation.status === 'archived'
          ? 'Esta invitación fue archivada'
          : 'Esta invitación ha expirado',
      status: invitation.status,
    });
  }

  res.json({
    slug: invitation.slug,
    status: invitation.status,
    templateId: invitation.templateId,
    paymentAmount: invitation.paymentAmount,
    eventData: {
      eventType: invitation.eventData?.eventType,
      title: invitation.eventData?.title,
      hosts: invitation.eventData?.hosts,
      eventDate: invitation.eventData?.eventDate,
      dressCode: invitation.eventData?.dressCode,
      musicUrl: invitation.eventData?.musicUrl,
      coverImage: invitation.eventData?.coverImage,
      cardBackgroundImage: invitation.eventData?.cardBackgroundImage,
      galleryImages: invitation.eventData?.galleryImages,
      welcomeMessage: invitation.eventData?.welcomeMessage,
      cardPrice: invitation.eventData?.cardPrice,
    },
    locations: invitation.locations,
    giftRegistry: invitation.giftRegistry,
  });
};

export const getInvitationForHost = async (req, res) => {
  const slug = req.params.slug.toLowerCase().trim();
  const invitation =
    req.invitation || (await Invitation.findOne({ slug }));

  if (!invitation) {
    return res.status(404).json({ message: 'Invitación no encontrada' });
  }

  if (
    invitation.status === 'purging' ||
    (invitation.status === 'archived' && !req.isAdmin)
  ) {
    return res.status(410).json({
      message: 'Esta invitación ya no está disponible en el panel del cliente',
      status: invitation.status,
    });
  }

  const invitationData =
    typeof invitation.toObject === 'function'
      ? invitation.toObject()
      : { ...invitation };
  delete invitationData.hostToken;
  return res.json(invitationData);
};

// Crear borrador público (el cliente arma su invitación antes de pagar)
export const createInvitation = async (req, res) => {
  const uploadedImageIds = [];

  try {
    const payload = getInvitationPayload(req);
    const {
      slug,
      templateId,
      hostContact,
      eventData,
      productionNotes,
      locations,
      giftRegistry,
    } = payload;

    if (!slug || !eventData?.title || !eventData?.eventDate) {
      return res.status(400).json({
        message: 'Faltan datos obligatorios: slug, título y fecha del evento',
      });
    }

    const normalizedSlug = normalizeInvitationSlug(slug);
    if (!validateInvitationSlug(normalizedSlug)) {
      return res.status(400).json({
        message:
          'El enlace debe tener entre 3 y 60 caracteres, usar letras, números y guiones, y no ser una ruta reservada.',
      });
    }
    const existing = await Invitation.findOne({ slug: normalizedSlug });
    if (existing) {
      return res.status(409).json({ message: 'Ese enlace personalizado ya está en uso' });
    }

    const uploadedFiles = req.files || {};
    const coverFile = uploadedFiles.coverImage?.[0];
    const galleryFiles = uploadedFiles.galleryImages || [];
    const savedCover = coverFile
      ? await storeInvitationImage(coverFile.buffer, coverFile.mimetype)
      : null;
    if (savedCover) uploadedImageIds.push(savedCover.id);

    const savedGallery = [];
    for (const file of galleryFiles) {
      const savedImage = await storeInvitationImage(file.buffer, file.mimetype);
      uploadedImageIds.push(savedImage.id);
      savedGallery.push(savedImage.url);
    }

    const eventDataWithImages = {
      ...eventData,
      ...(savedCover ? { coverImage: savedCover.url } : {}),
      ...(galleryFiles.length > 0 ? { galleryImages: savedGallery } : {}),
    };

    const origin = req.isAdmin
      ? ['manual-client', 'test'].includes(payload.origin)
        ? payload.origin
        : 'manual-client'
      : 'web-request';
    const invitation = await Invitation.create({
      slug: normalizedSlug,
      templateId: templateId || 'Vintage',
      status: 'draft', // Siempre nace como borrador hasta el pago
      isPaid: false,
      origin,
      orderStatus:
        origin === 'web-request'
          ? 'new'
          : origin === 'manual-client'
          ? 'in_progress'
          : 'not_applicable',
      hostContact,
      eventData: eventDataWithImages,
      productionNotes,
      locations,
      giftRegistry,
    });

    res.status(201).json({
      message: 'Borrador creado correctamente',
      invitation,
      hostPanelUrl: `/panel/${invitation.slug}#token=${invitation.hostToken}`,
    });
  } catch (error) {
    console.error('Error al crear borrador:', error);
    if (uploadedImageIds.length > 0) {
      const cleanupResults = await Promise.allSettled(
        uploadedImageIds.map(deleteInvitationImage)
      );
      cleanupResults.forEach((result) => {
        if (result.status === 'rejected') {
          console.error('No se pudo limpiar una imagen de un borrador fallido:', result.reason);
        }
      });
    }

    res.status(error.status || 500).json({
      message: error.status ? error.message : 'Error interno al crear la invitación',
    });
  }
};

export const createAdminInvitation = (req, res) => {
  req.isAdmin = true;
  return createInvitation(req, res);
};

// Activar invitación tras confirmar el pago (solo Admin o Webhook)
export const activateInvitation = async (req, res) => {
  try {
    const slug = req.params.slug.toLowerCase().trim();
    const invitation = await Invitation.findOne({ slug });

    if (!invitation) {
      return res.status(404).json({ message: 'Invitación no encontrada' });
    }

    if (invitation.status === 'archived' || invitation.status === 'expired') {
      return res.status(409).json({
        message: 'No se puede activar una invitación archivada o vencida',
      });
    }

    invitation.status = 'active';
    invitation.isPaid = true;
    if (!['test', 'demo'].includes(invitation.origin) && !isDemoInvitation(invitation)) {
      invitation.orderStatus = 'completed';
    }
    await invitation.save();

    res.json({
      message: 'Invitación activada y lista para compartir por WhatsApp',
      publicUrl: `/${invitation.slug}`,
      hostPanelUrl: `/panel/${invitation.slug}#token=${invitation.hostToken}`,
      invitation,
    });
  } catch (error) {
    console.error('Error al activar invitación:', error);
    res.status(500).json({ message: 'Error interno al activar la invitación' });
  }
};

export const expireInvitation = async (req, res) => {
  try {
    const slug = req.params.slug.toLowerCase().trim();
    const invitation = await Invitation.findOne({ slug });

    if (!invitation) {
      return res.status(404).json({ message: 'Invitación no encontrada' });
    }

    if (invitation.status !== 'active' || isDemoInvitation(invitation)) {
      return res.status(409).json({
        message: 'Solo se pueden finalizar invitaciones activas que no sean demos',
      });
    }

    invitation.status = 'expired';
    await invitation.save();

    return res.json({
      message: 'Invitación finalizada; el enlace público quedó desactivado',
      invitation,
    });
  } catch (error) {
    console.error('Error al finalizar invitación:', error);
    return res.status(500).json({
      message: 'Error interno al finalizar la invitación',
    });
  }
};

export const reactivateInvitation = async (req, res) => {
  try {
    const slug = req.params.slug.toLowerCase().trim();
    const invitation = await Invitation.findOne({ slug });

    if (!invitation) {
      return res.status(404).json({ message: 'Invitación no encontrada' });
    }

    if (invitation.status !== 'expired' || isDemoInvitation(invitation)) {
      return res.status(409).json({
        message: 'Solo se pueden reactivar invitaciones finalizadas que no sean demos',
      });
    }

    invitation.status = 'active';
    await invitation.save();

    return res.json({
      message: 'Invitación reactivada y disponible para compartir',
      invitation,
    });
  } catch (error) {
    console.error('Error al reactivar invitación:', error);
    return res.status(500).json({
      message: 'Error interno al reactivar la invitación',
    });
  }
};

export const archiveInvitation = async (req, res) => {
  try {
    const slug = req.params.slug.toLowerCase().trim();
    const invitation = await Invitation.findOne({ slug });

    if (!invitation) {
      return res.status(404).json({ message: 'Invitación no encontrada' });
    }

    if (
      invitation.status !== 'draft' ||
      invitation.isPaid ||
      isDemoInvitation(invitation)
    ) {
      return res.status(409).json({
        message: 'Solo se pueden archivar borradores no pagados',
      });
    }

    invitation.status = 'archived';
    await invitation.save();

    return res.json({
      message: 'Borrador archivado correctamente',
      invitation,
    });
  } catch (error) {
    console.error('Error al archivar borrador:', error);
    return res.status(500).json({ message: 'Error interno al archivar el borrador' });
  }
};

export const restoreInvitation = async (req, res) => {
  try {
    const slug = req.params.slug.toLowerCase().trim();
    const invitation = await Invitation.findOne({ slug });

    if (!invitation) {
      return res.status(404).json({ message: 'Invitación no encontrada' });
    }

    if (
      invitation.status !== 'archived' ||
      invitation.isPaid ||
      isDemoInvitation(invitation)
    ) {
      return res.status(409).json({
        message: 'Solo se pueden restaurar borradores archivados no pagados',
      });
    }

    invitation.status = 'draft';
    invitation.isPaid = false;
    await invitation.save();

    return res.json({
      message: 'Borrador restaurado correctamente',
      invitation,
    });
  } catch (error) {
    console.error('Error al restaurar borrador:', error);
    return res.status(500).json({ message: 'Error interno al restaurar el borrador' });
  }
};

export const purgeArchivedInvitation = async (req, res) => {
  try {
    const slug = req.params.slug.toLowerCase().trim();
    const invitation = await Invitation.findOne({ slug });

    if (!invitation) {
      return res.status(404).json({ message: 'Invitación no encontrada' });
    }

    if (
      !['archived', 'purging'].includes(invitation.status) ||
      invitation.isPaid ||
      isDemoInvitation(invitation)
    ) {
      return res.status(409).json({
        message: 'Solo se pueden eliminar borradores archivados y no pagados',
      });
    }

    const guestCount = await Guest.countDocuments({
      invitationId: invitation._id,
    });
    if (guestCount > 0) {
      return res.status(409).json({
        message:
          'No se puede eliminar: esta invitación tiene confirmaciones de invitados asociadas',
      });
    }

    let invitationToPurge = invitation;
    if (invitation.status === 'archived') {
      invitationToPurge = await Invitation.findOneAndUpdate(
        { _id: invitation._id, status: 'archived' },
        { $set: { status: 'purging' } },
        { new: true }
      );
      if (!invitationToPurge) {
        return res.status(409).json({
          message: 'El borrador cambió de estado. Actualizá la bandeja e intentá otra vez.',
        });
      }
    }

    const imageUrls = [
      invitationToPurge.eventData?.coverImage,
      ...(invitationToPurge.eventData?.galleryImages || []).map((image) =>
        typeof image === 'string' ? image : image?.url
      ),
    ];
    const imageIds = [
      ...new Set(
        imageUrls
          .map((url) =>
            String(url || '').match(/\/api\/images\/([a-f\d]{24})(?:[?#].*)?$/i)?.[1]
          )
          .filter(Boolean)
      ),
    ];

    try {
      for (const imageId of imageIds) {
        await deleteInvitationImage(imageId);
      }
    } catch (error) {
      console.error(`No se pudieron eliminar todas las imágenes de ${slug}:`, error);
      return res.status(500).json({
        message:
          'El borrado quedó pendiente por un error al limpiar las fotos. Podés reintentarlo desde Archivadas.',
      });
    }

    const deletion = await Invitation.deleteOne({
      _id: invitationToPurge._id,
      status: 'purging',
    });
    if (deletion.deletedCount !== 1) {
      return res.status(409).json({
        message: 'No se pudo completar el borrado. Actualizá la bandeja e intentá otra vez.',
      });
    }

    return res.json({ message: 'Borrador eliminado permanentemente' });
  } catch (error) {
    console.error('Error al eliminar borrador archivado:', error);
    return res.status(500).json({
      message: 'Error interno al eliminar el borrador archivado',
    });
  }
};

export const updateOrderStatus = async (req, res) => {
  try {
    const slug = req.params.slug.toLowerCase().trim();
    const { orderStatus } = req.body;
    const validStatuses = [
      'new',
      'in_progress',
      'demo_sent',
      'awaiting_payment',
      'completed',
      'closed',
      'unclassified',
    ];

    if (!validStatuses.includes(orderStatus)) {
      return res.status(400).json({ message: 'Estado de seguimiento inválido' });
    }

    const invitation = await Invitation.findOne({ slug });
    if (!invitation) {
      return res.status(404).json({ message: 'Invitación no encontrada' });
    }

    if (
      invitation.origin === 'test' ||
      isDemoInvitation(invitation)
    ) {
      return res.status(409).json({
        message: 'Las pruebas y demos no llevan seguimiento de pedido',
      });
    }

    if (['archived', 'purging'].includes(invitation.status)) {
      return res.status(409).json({
        message: 'No se puede cambiar el seguimiento de una invitación archivada',
      });
    }

    if (orderStatus === 'completed' && invitation.status !== 'active') {
      return res.status(409).json({
        message: 'El pedido se marca como completado al activar la invitación',
      });
    }

    invitation.orderStatus = orderStatus;
    await invitation.save();
    return res.json(invitation);
  } catch (error) {
    console.error('Error al actualizar seguimiento del pedido:', error);
    return res.status(500).json({
      message: 'Error interno al actualizar el seguimiento del pedido',
    });
  }
};

export const setInvitationPaymentAmount = async (req, res) => {
  try {
    const slug = req.params.slug.toLowerCase().trim();
    const rawAmount = req.body?.paymentAmount;
    const amount = Number(rawAmount);
    if (
      (typeof rawAmount !== 'number' && typeof rawAmount !== 'string') ||
      !Number.isFinite(amount) ||
      amount <= 0
    ) {
      return res.status(400).json({
        message: 'El importe acordado debe ser un número mayor que cero',
      });
    }

    const invitation = await Invitation.findOne({ slug });
    if (!invitation) {
      return res.status(404).json({ message: 'Invitación no encontrada' });
    }

    if (invitation.isPaid || invitation.status !== 'draft') {
      return res.status(409).json({
        message: 'Solo se puede cotizar una invitación en borrador y sin pagar',
      });
    }
    if (invitation.paymentAmountLockedAt) {
      return res.status(409).json({
        message: 'Ya se generó un enlace de pago; el importe acordado no se puede modificar',
      });
    }

    invitation.paymentAmount = Math.round((amount + Number.EPSILON) * 100) / 100;
    if (!['test', 'demo'].includes(invitation.origin) && !isDemoInvitation(invitation)) {
      invitation.orderStatus = 'awaiting_payment';
    }
    await invitation.save();
    return res.json(invitation);
  } catch (error) {
    console.error('Error al guardar el importe acordado:', error);
    return res.status(500).json({
      message: 'Error interno al guardar el importe acordado',
    });
  }
};

// Actualizar datos de una invitación (Anfitrión con su token o Admin)
export const updateInvitation = async (req, res) => {
  try {
    const slug = req.params.slug.toLowerCase().trim();
    const invitation = req.invitation || (await Invitation.findOne({ slug }));

    if (!invitation) {
      return res.status(404).json({ message: 'Invitación no encontrada' });
    }

    if (
      req.isAdmin &&
      (req.body.status !== undefined || req.body.isPaid !== undefined)
    ) {
      return res.status(400).json({
        message:
          'El estado de publicación y el pago se modifican desde las acciones del ciclo de vida',
      });
    }

    const {
      templateId,
      hostContact,
      eventData,
      productionNotes,
      locations,
      giftRegistry,
    } = req.body;

    if (templateId !== undefined) invitation.templateId = templateId;
    if (hostContact !== undefined) invitation.hostContact = hostContact;

    if (eventData && typeof eventData === 'object') {
      const currentEventData =
        typeof invitation.eventData?.toObject === 'function'
          ? invitation.eventData.toObject()
          : invitation.eventData || {};
      invitation.eventData = { ...currentEventData, ...eventData };
    }

    if (productionNotes && typeof productionNotes === 'object') {
      const currentNotes =
        typeof invitation.productionNotes?.toObject === 'function'
          ? invitation.productionNotes.toObject()
          : invitation.productionNotes || {};
      invitation.productionNotes = { ...currentNotes, ...productionNotes };
    }

    if (locations !== undefined) {
      invitation.locations = locations;
    }

    if (giftRegistry && typeof giftRegistry === 'object') {
      const currentGiftRegistry =
        typeof invitation.giftRegistry?.toObject === 'function'
          ? invitation.giftRegistry.toObject()
          : invitation.giftRegistry || {};
      invitation.giftRegistry = { ...currentGiftRegistry, ...giftRegistry };
    }

    await invitation.save();
    return res.json(invitation);
  } catch (error) {
    console.error('Error al actualizar invitación:', error);
    return res.status(500).json({ message: 'Error interno al actualizar la invitación' });
  }
};

// Listar todas las invitaciones y solicitudes (solo Admin)
export const listInvitations = async (req, res) => {
  try {
    const { status, origin, orderStatus } = req.query;
    const filter = { status: { $nin: ['archived', 'purging'] } };
    const combinedFilters = [];
    if (['draft', 'active', 'expired', 'archived'].includes(status)) {
      filter.status =
        status === 'archived'
          ? { $in: ['archived', 'purging'] }
          : status;
    }
    if (
      origin &&
      ['web-request', 'manual-client', 'test', 'demo', 'unclassified'].includes(origin)
    ) {
      if (origin === 'unclassified') {
        combinedFilters.push({
          $or: [{ origin: 'unclassified' }, { origin: { $exists: false } }],
        });
      } else if (origin === 'demo') {
        combinedFilters.push({
          $or: [{ origin: 'demo' }, { slug: /^demo-/ }],
        });
      } else {
        filter.origin = origin;
      }
    }
    if (
      orderStatus &&
      [
        'new',
        'in_progress',
        'demo_sent',
        'awaiting_payment',
        'completed',
        'closed',
        'not_applicable',
        'unclassified',
      ].includes(orderStatus)
    ) {
      if (orderStatus === 'unclassified') {
        combinedFilters.push({
          $or: [
            { orderStatus: 'unclassified' },
            { orderStatus: { $exists: false } },
          ],
        });
      } else {
        filter.orderStatus = orderStatus;
      }
    }
    if (combinedFilters.length > 0) {
      filter.$and = combinedFilters;
    }

    const requestedPage = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const pageSize = Math.min(
      50,
      Math.max(1, Number.parseInt(req.query.pageSize, 10) || 25)
    );
    const total = await Invitation.countDocuments(filter);
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const page = Math.min(requestedPage, totalPages);
    const invitations = await Invitation.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .lean();

    return res.json({ items: invitations, page, pageSize, total });
  } catch (error) {
    console.error('Error al listar invitaciones:', error);
    return res.status(500).json({
      message: 'Error al listar las invitaciones',
      error: error.message,
    });
  }
};