import mongoose from 'mongoose';
import sharp from 'sharp';

const GRIDFS_BUCKET_NAME = 'invitationImages';

export function getInvitationImageBucket() {
  const database = mongoose.connection.db;
  if (!database) {
    const error = new Error('El almacenamiento de imágenes no está disponible.');
    error.status = 503;
    throw error;
  }

  return new mongoose.mongo.GridFSBucket(database, {
    bucketName: GRIDFS_BUCKET_NAME,
  });
}

export function detectImageContentType(buffer) {
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return 'image/jpeg';
  }

  if (
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return 'image/png';
  }

  if (
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'image/webp';
  }

  return '';
}

export async function optimizeInvitationImage(buffer, contentType) {
  const detectedContentType = detectImageContentType(buffer);
  if (detectedContentType !== contentType) {
    const error = new Error('El archivo no coincide con un formato de imagen permitido.');
    error.status = 400;
    throw error;
  }

  try {
    return await sharp(buffer, { limitInputPixels: 60_000_000 })
      .rotate()
      .resize({
        width: 1920,
        height: 1920,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({ quality: 82 })
      .toBuffer();
  } catch {
    const error = new Error('No se pudo procesar la imagen. Verificá que el archivo no esté dañado.');
    error.status = 400;
    throw error;
  }
}

export async function storeInvitationImage(buffer, contentType) {
  const optimizedBuffer = await optimizeInvitationImage(buffer, contentType);
  const storedContentType = 'image/webp';
  const bucket = getInvitationImageBucket();
  const fileId = new mongoose.mongo.ObjectId();
  const uploadStream = bucket.openUploadStreamWithId(
    fileId,
    `invitation-${fileId.toString()}.webp`,
    {
      contentType: storedContentType,
      metadata: { contentType: storedContentType },
    }
  );

  try {
    await new Promise((resolve, reject) => {
      uploadStream.once('error', reject);
      uploadStream.once('finish', resolve);
      uploadStream.end(optimizedBuffer);
    });
  } catch (error) {
    try {
      await bucket.delete(fileId);
    } catch (cleanupError) {
      console.error('No se pudo limpiar una carga de imagen incompleta:', cleanupError);
    }
    throw error;
  }

  return {
    id: fileId.toString(),
    url: `/api/images/${fileId.toString()}`,
  };
}

export async function deleteInvitationImage(fileId) {
  const bucket = getInvitationImageBucket();
  const imageObjectId = new mongoose.mongo.ObjectId(fileId);
  const imageExists = await bucket.find({ _id: imageObjectId }).hasNext();
  if (imageExists) {
    await bucket.delete(imageObjectId);
  }
}
