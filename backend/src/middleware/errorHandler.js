import multer from 'multer';
import { AppError } from '../utils/validation.js';

/**
 * Centralized Express error-handling middleware
 */
export function errorHandler(err, req, res, next) {
  // If response headers already sent, delegate to default Express handler
  if (res.headersSent) {
    return next(err);
  }

  // Default error properties
  let statusCode = err.statusCode || 500;
  let errorCode = (err.isOperational && typeof err.code === 'string') ? err.code : 'INTERNAL_SERVER_ERROR';
  let message = err.message || 'An unexpected internal server error occurred.';
  let details = err.details || null;

  // Handle Multer errors
  if (err instanceof multer.MulterError) {
    statusCode = 400;
    errorCode = 'UPLOAD_ERROR';
    if (err.code === 'LIMIT_FILE_SIZE') {
      message = 'Image upload exceeds the maximum allowed size of 7 MB.';
    } else if (err.code === 'LIMIT_FILE_COUNT') {
      message = 'Maximum of 5 photographs allowed per upload request.';
    } else if (err.code === 'LIMIT_UNEXPECTED_FILE') {
      message = `Unexpected upload field '${err.field}'. Photos must be uploaded under the 'photos' field.`;
    } else {
      message = `Upload error: ${err.message}`;
    }
  }

  // Handle Mongoose / MongoDB CastError (invalid ObjectId)
  if (err.name === 'CastError') {
    statusCode = 400;
    errorCode = 'INVALID_IDENTIFIER';
    message = `Invalid identifier format for '${err.path}': '${err.value}'`;
  }

  // Handle Mongoose Validation Errors
  if (err.name === 'ValidationError') {
    statusCode = 400;
    errorCode = 'VALIDATION_ERROR';
    const errors = Object.values(err.errors).map((e) => e.message);
    message = 'Validation failed: ' + errors.join('; ');
    details = errors;
  }

  // Handle MongoDB Duplicate Key Error (Code 11000)
  if (err.code === 11000) {
    statusCode = 409;
    errorCode = 'RESOURCE_CONFLICT';
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    const value = err.keyValue ? err.keyValue[field] : '';
    message = `Duplicate resource error: A record with ${field} '${value}' already exists.`;
  }

  // Handle malformed JSON body
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    statusCode = 400;
    errorCode = 'MALFORMED_JSON';
    message = 'Malformed JSON body in request.';
  }

  // In non-development mode, ensure 500 errors don't leak internal error details
  if (statusCode === 500 && process.env.NODE_ENV === 'production') {
    message = 'An unexpected internal server error occurred. Please contact administrator.';
    details = null;
  }

  // Log 500 errors to console for server debugging
  if (statusCode >= 500) {
    console.error('[ServerError]', err);
  }

  res.status(statusCode).json({
    success: false,
    error: {
      code: errorCode,
      message: message,
      details: details,
    },
  });
}
