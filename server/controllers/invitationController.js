import Invitation from '../models/Invitation.js';
import {
  deleteInvitationImage,
  storeInvitationImage,
} from '../services/invitationImageStorage.js';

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

// Obtener una invitación por su slug (oculta hostToken y notas internas al público)
export const getInvitationBySlug = async (req, res) => {
  const slug = req.params.slug.toLowerCase().trim();
  const invitation = await Invitation.findOne({ slug }).select('-hostToken -productionNotes');

  if (!invitation) {
    return res.status(404).json({ message: 'Invitación no encontrada' });
  }

  if (invitation.status === 'expired') {
    return res.status(410).json({
      message: 'Esta invitación ha expirado',
      status: invitation.status,
    });
  }

  res.json(invitation);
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

    const normalizedSlug = slug.toLowerCase().trim();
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

    const invitation = await Invitation.create({
      slug: normalizedSlug,
      templateId: templateId || 'Vintage',
      status: 'draft', // Siempre nace como borrador hasta el pago
      isPaid: false,
      hostContact,
      eventData: eventDataWithImages,
      productionNotes,
      locations,
      giftRegistry,
    });

    res.status(201).json({
      message: 'Borrador creado correctamente',
      invitation,
      hostPanelUrl: `/panel/${invitation.slug}?token=${invitation.hostToken}`,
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

// Activar invitación tras confirmar el pago (solo Admin o Webhook)
export const activateInvitation = async (req, res) => {
  try {
    const slug = req.params.slug.toLowerCase().trim();
    const invitation = await Invitation.findOne({ slug });

    if (!invitation) {
      return res.status(404).json({ message: 'Invitación no encontrada' });
    }

    invitation.status = 'active';
    invitation.isPaid = true;
    await invitation.save();

    res.json({
      message: 'Invitación activada y lista para compartir por WhatsApp',
      publicUrl: `/invitacion/${invitation.slug}`,
      hostPanelUrl: `/panel/${invitation.slug}?token=${invitation.hostToken}`,
      invitation,
    });
  } catch (error) {
    console.error('Error al activar invitación:', error);
    res.status(500).json({ message: 'Error interno al activar la invitación' });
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

    // Solo el admin general puede cambiar status o isPaid manualmente
    if (req.isAdmin) {
      if (req.body.status !== undefined) invitation.status = req.body.status;
      if (req.body.isPaid !== undefined) invitation.isPaid = Boolean(req.body.isPaid);
    }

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
    const { status } = req.query;
    const filter = {};
    if (status && ['draft', 'active', 'expired'].includes(status)) {
      filter.status = status;
    }

    const invitations = await Invitation.find(filter)
      .sort({ createdAt: -1 })
      .lean();

    return res.json(invitations);
  } catch (error) {
    console.error('Error al listar invitaciones:', error);
    return res.status(500).json({
      message: 'Error al listar las invitaciones',
      error: error.message,
    });
  }
};