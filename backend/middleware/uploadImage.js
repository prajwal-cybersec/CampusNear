/**
 * uploadImage.js
 * Multer middleware that accepts a single "image" field.
 * Keeps the file in memory (as a Buffer) so we can convert it to a
 * Base64 data-URL and store it directly in MongoDB — no disk or cloud
 * storage service required for local dev.
 *
 * Limits:
 *   - Only JPEG / PNG / WebP accepted
 *   - Maximum 2 MB per upload
 */
import multer from 'multer';

const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB

const storage = multer.memoryStorage();

function fileFilter(_req, file, cb) {
  if (ALLOWED_MIME.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Only JPEG, PNG, or WebP images are allowed.'));
  }
}

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: MAX_SIZE_BYTES },
});

// Use as:  router.post('/', upload.single('image'), ...)
// After this middleware, req.file contains { buffer, mimetype, ... }
export default upload;
