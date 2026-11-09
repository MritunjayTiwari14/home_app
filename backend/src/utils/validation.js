import mongoose from 'mongoose';

/**
 * Custom application error class with HTTP status code
 */
export class AppError extends Error {
  constructor(message, statusCode = 400, details = null, code = null) {
    super(message);
    this.statusCode = statusCode;
    // Without an explicit code the error handler used to report every AppError
    // (400/403/404/409) as INTERNAL_SERVER_ERROR.
    this.code = code || AppError.codeForStatus(statusCode);
    this.details = details;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }

  static codeForStatus(statusCode) {
    switch (statusCode) {
      case 400: return 'BAD_REQUEST';
      case 401: return 'UNAUTHORIZED';
      case 403: return 'FORBIDDEN';
      case 404: return 'NOT_FOUND';
      case 409: return 'RESOURCE_CONFLICT';
      case 413: return 'PAYLOAD_TOO_LARGE';
      default: return statusCode >= 500 ? 'INTERNAL_SERVER_ERROR' : 'REQUEST_ERROR';
    }
  }
}

/**
 * Check if a string is a valid MongoDB ObjectId
 * @param {string} id 
 * @returns {boolean}
 */
export function isValidObjectId(id) {
  if (!id || typeof id !== 'string') return false;
  return mongoose.Types.ObjectId.isValid(id) && String(new mongoose.Types.ObjectId(id)) === id;
}

/**
 * Validate that a parameter is a valid ObjectId, throws AppError if invalid
 * @param {string} id 
 * @param {string} [paramName='ID']
 */
export function assertValidObjectId(id, paramName = 'ID') {
  if (!isValidObjectId(id)) {
    throw new AppError(`Invalid ${paramName} format. Must be a 24-character hex string.`, 400);
  }
}

/**
 * Validate that a value is a positive integer (> 0)
 * @param {any} value 
 * @param {string} [fieldName='Quantity']
 * @returns {number}
 */
export function validatePositiveInteger(value, fieldName = 'Quantity') {
  const num = Number(value);
  if (!Number.isInteger(num) || num <= 0) {
    throw new AppError(`${fieldName} must be a positive integer greater than 0.`, 400);
  }
  return num;
}

/**
 * Validate an enum value against an allowed set
 * @param {any} value 
 * @param {string[]} allowedValues 
 * @param {string} fieldName 
 * @returns {string}
 */
export function validateEnum(value, allowedValues, fieldName) {
  if (!value || !allowedValues.includes(value)) {
    throw new AppError(
      `Invalid ${fieldName}: '${value}'. Allowed values are: ${allowedValues.join(', ')}`,
      400
    );
  }
  return value;
}

/**
 * Parse and validate pagination parameters from request query
 * @param {object} query 
 * @param {number} [defaultLimit=20] 
 * @param {number} [maxLimit=100] 
 * @returns {{ page: number, limit: number, skip: number }}
 */
export function parsePagination(query, defaultLimit = 20, maxLimit = 100) {
  let page = parseInt(query.page, 10);
  let limit = parseInt(query.limit, 10);

  if (isNaN(page) || page < 1) page = 1;
  if (isNaN(limit) || limit < 1) limit = defaultLimit;
  if (limit > maxLimit) limit = maxLimit;

  const skip = (page - 1) * limit;

  return { page, limit, skip };
}
