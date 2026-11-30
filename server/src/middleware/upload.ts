import path from 'path';
import multer from 'multer';
import { AppError } from '../utils/errors';

export const MAX_UPLOAD_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export const SUPPORTED_IMPORT_EXTENSIONS = new Set([
  '.txt',
  '.md',
  '.markdown',
  '.html',
  '.htm',
  '.docx',
  '.pdf',
  '.json',
  '.csv',
]);

const ALLOWED_MIME_TYPES = new Set([
  'text/plain',
  'text/markdown',
  'text/x-markdown',
  'text/html',
  'text/csv',
  'application/csv',
  'application/json',
  'text/json',
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/octet-stream',
]);

export const uploadDocumentMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_SIZE_BYTES,
    files: 1,
  },
  fileFilter(_req, file, cb) {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!SUPPORTED_IMPORT_EXTENSIONS.has(ext)) {
      cb(
        new AppError(
          400,
          'Unsupported file format. Supported formats: .txt, .md, .html, .docx, .pdf, .json, and .csv.',
          'UNSUPPORTED_FILE_TYPE'
        )
      );
      return;
    }

    if (file.mimetype && !ALLOWED_MIME_TYPES.has(file.mimetype.toLowerCase())) {
      cb(
        new AppError(
          400,
          'Invalid file MIME type for the selected extension.',
          'INVALID_MIME_TYPE'
        )
      );
      return;
    }

    cb(null, true);
  },
});
