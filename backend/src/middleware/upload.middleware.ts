import multer from 'multer';
import { BadRequestError } from '../utils/errors';

// 4.5 MB decimal leaves headroom for multipart/form-data fields under Vercel's 4.5 MiB payload cap.
export const MAX_DOCUMENT_SIZE_BYTES = 4_500_000; // 4.5 MB

const ALLOWED_MIME_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/jpg', 'image/png']);

export function normalizeMimeType(mime: string): string {
  return mime === 'image/jpg' ? 'image/jpeg' : mime;
}

export function validateFileMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 4) return false;
  const normalized = normalizeMimeType(mimeType);

  if (normalized === 'application/pdf') {
    return buffer.subarray(0, 4).toString('ascii') === '%PDF';
  }
  if (normalized === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (normalized === 'image/png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  return false;
}

export const documentUploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_DOCUMENT_SIZE_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const normalized = normalizeMimeType(file.mimetype.toLowerCase());
    if (!ALLOWED_MIME_TYPES.has(normalized)) {
      return cb(
        new BadRequestError('Unsupported file type. Only PDF, JPG, and PNG files are allowed.'),
      );
    }
    return cb(null, true);
  },
});
