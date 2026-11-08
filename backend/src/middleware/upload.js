import multer from 'multer';
import { AppError } from '../utils/validation.js';

// Allowed MIME types for inspection photographs
export const ALLOWED_PHOTO_MIMETYPES = ['image/jpeg', 'image/png', 'image/webp'];

// Maximum file size: 7 MB per image
export const MAX_PHOTO_FILE_SIZE = 7 * 1024 * 1024;

// Maximum photos per upload request: 5
export const MAX_PHOTOS_PER_REQUEST = 5;

// In-memory storage so files are never written to disk
const storage = multer.memoryStorage();

// File filter function
function fileFilter(req, file, cb) {
  if (ALLOWED_PHOTO_MIMETYPES.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(
      new AppError(
        `Unsupported file type '${file.mimetype}'. Only JPEG, PNG, and WebP images are permitted.`,
        400
      ),
      false
    );
  }
}

// Multer upload instance for inspection photos
export const uploadPhotos = multer({
  storage: storage,
  limits: {
    fileSize: MAX_PHOTO_FILE_SIZE,
    files: MAX_PHOTOS_PER_REQUEST,
  },
  fileFilter: fileFilter,
}).array('photos', MAX_PHOTOS_PER_REQUEST);

// Multer upload instance for signatures
export const uploadSignatures = multer({
  storage: storage,
  limits: {
    fileSize: 3 * 1024 * 1024, // 3MB limit for signature images
    files: 2,
  },
  fileFilter: fileFilter,
}).fields([
  { name: 'studentSignature', maxCount: 1 },
  { name: 'securitySignature', maxCount: 1 },
  { name: 'inspectionSignature', maxCount: 1 },
  { name: 'signature', maxCount: 1 },
]);
