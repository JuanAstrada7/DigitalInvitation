import multer from 'multer';

const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;
const allowedImageTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_SIZE_BYTES,
    files: 4,
    fields: 1,
    parts: 5,
  },
  fileFilter: (req, file, callback) => {
    if (!allowedImageTypes.has(file.mimetype)) {
      const error = new Error('Adjuntá imágenes JPG, PNG o WebP.');
      error.status = 400;
      callback(error);
      return;
    }

    callback(null, true);
  },
});

export function parseInvitationImageUploads(req, res, next) {
  upload.fields([
    { name: 'coverImage', maxCount: 1 },
    { name: 'galleryImages', maxCount: 3 },
  ])(req, res, (error) => {
    if (!error) {
      next();
      return;
    }

    if (error instanceof multer.MulterError) {
      if (error.code === 'LIMIT_FILE_SIZE') {
        res.status(413).json({ message: 'Cada foto puede pesar hasta 5 MB.' });
        return;
      }

      res.status(400).json({
        message: 'Adjuntá una portada y hasta tres fotos de galería.',
      });
      return;
    }

    if (error.status) {
      res.status(error.status).json({ message: error.message });
      return;
    }

    next(error);
  });
}
