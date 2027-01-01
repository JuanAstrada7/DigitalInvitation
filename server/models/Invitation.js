import mongoose from 'mongoose';
import crypto from 'crypto';

const invitationSchema = new mongoose.Schema(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      minlength: 3,
      maxlength: 60,
      match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    },
    templateId: {
      type: String,
      default: 'Vintage',
    },
    status: {
      type: String,
      enum: ['draft', 'active', 'expired', 'archived', 'purging'],
      default: 'draft',
    },
    origin: {
      type: String,
      enum: ['web-request', 'manual-client', 'test', 'demo', 'unclassified'],
      default: 'unclassified',
    },
    orderStatus: {
      type: String,
      enum: [
        'new',
        'in_progress',
        'demo_sent',
        'awaiting_payment',
        'completed',
        'closed',
        'not_applicable',
        'unclassified',
      ],
      default: 'unclassified',
    },
    isPaid: {
      type: Boolean,
      default: false,
    },
    paymentAmount: {
      type: Number,
      default: null,
      min: 0,
    },
    paymentAmountLockedAt: {
      type: Date,
      default: null,
    },
    hostToken: {
      type: String,
      default: () => crypto.randomBytes(24).toString('hex'),
    },
    hostContact: {
      name: { type: String, default: '', trim: true },
      whatsapp: { type: String, default: '', trim: true },
      email: { type: String, default: '', trim: true },
    },
    eventData: {
      eventType: { type: String, default: 'wedding' },
      title: { type: String, required: true },
      hosts: [{ type: String }],
      eventDate: { type: Date, required: true },
      rsvpDeadline: { type: Date },
      dressCode: { type: String, default: 'Elegante' },
      musicUrl: { type: String, default: '' },
      coverImage: { type: String, default: '' },
      cardBackgroundImage: { type: String, default: '' },
      galleryImages: [{ type: String }],
      welcomeMessage: { type: String, default: '' },
      cardPrice: { type: Number, default: 0, min: 0 }, // Valor de referencia de la tarjeta
    },
    locations: {
      ceremony: {
        title: String,
        address: String,
        mapUrl: String,
        time: String,
      },
      party: {
        title: String,
        address: String,
        mapUrl: String,
        time: String,
      },
    },
    giftRegistry: {
      enabled: { type: Boolean, default: false },
      message: { type: String, default: '', trim: true },
      bankName: { type: String, default: '', trim: true },
      cbu: { type: String, default: '', trim: true },
      alias: { type: String, default: '', trim: true },
      holderName: { type: String, default: '', trim: true },
    },
    productionNotes: {
      musicReference: { type: String, default: '', trim: true },
      photosReference: { type: String, default: '', trim: true },
    },
  },
  {
    timestamps: true,
  }
);

export default mongoose.model('Invitation', invitationSchema);