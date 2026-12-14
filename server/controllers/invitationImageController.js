import mongoose from 'mongoose';
import { getInvitationImageBucket } from '../services/invitationImageStorage.js';

const allowedImageTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);

export async function getInvitationImage(req, res, next) {
  if (!/^[a-f\d]{24}$/i.test(req.params.id)) {
    res.status(404).json({ message: 'Imagen no encontrada' });
    return;
  }

  const fileId = new mongoose.mongo.ObjectId(req.params.id);

  try {
    const bucket = getInvitationImageBucket();
    const [file] = await bucket.find({ _id: fileId }).limit(1).toArray();

    if (!file || !allowedImageTypes.has(file.metadata?.contentType)) {
      res.status(404).json({ message: 'Imagen no encontrada' });
      return;
    }

    res.set({
      'Cache-Control': 'public, max-age=31536000, immutable',
      'Content-Disposition': 'inline',
      'Content-Type': file.metadata.contentType,
      'X-Content-Type-Options': 'nosniff',
    });

    const downloadStream = bucket.openDownloadStream(fileId);
    downloadStream.on('error', (error) => {
      if (res.headersSent) {
        res.destroy(error);
        return;
      }
      next(error);
    });
    downloadStream.pipe(res);
  } catch (error) {
    next(error);
  }
}
