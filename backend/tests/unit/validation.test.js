import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidObjectId,
  assertValidObjectId,
  validatePositiveInteger,
  validateEnum,
  parsePagination,
  AppError,
} from '../../src/utils/validation.js';

describe('Validation Utilities', () => {
  describe('isValidObjectId & assertValidObjectId', () => {
    it('should validate valid 24-character hexadecimal MongoDB ObjectIds', () => {
      assert.equal(isValidObjectId('507f1f77bcf86cd799439011'), true);
      assert.equal(isValidObjectId('60d5ec49c123456789abcdef'), true);
      assert.doesNotThrow(() => assertValidObjectId('507f1f77bcf86cd799439011'));
    });

    it('should reject invalid or malformed ObjectIds', () => {
      assert.equal(isValidObjectId('invalid-id'), false);
      assert.equal(isValidObjectId('12345'), false);
      assert.equal(isValidObjectId('507f1f77bcf86cd79943901g'), false); // 'g' is not hex
      assert.equal(isValidObjectId(null), false);
      assert.equal(isValidObjectId(undefined), false);
      assert.equal(isValidObjectId(123), false);

      assert.throws(
        () => assertValidObjectId('invalid-id', 'Hostel ID'),
        (err) => err instanceof AppError && err.statusCode === 400
      );
    });
  });

  describe('validatePositiveInteger', () => {
    it('should accept positive integers', () => {
      assert.equal(validatePositiveInteger(1), 1);
      assert.equal(validatePositiveInteger('5'), 5);
      assert.equal(validatePositiveInteger(100), 100);
    });

    it('should reject zero, negative numbers, and floating points', () => {
      assert.throws(
        () => validatePositiveInteger(0, 'Quantity'),
        (err) => err instanceof AppError && err.statusCode === 400
      );
      assert.throws(
        () => validatePositiveInteger(-4, 'Quantity'),
        (err) => err instanceof AppError && err.statusCode === 400
      );
      assert.throws(
        () => validatePositiveInteger(2.5, 'Quantity'),
        (err) => err instanceof AppError && err.statusCode === 400
      );
      assert.throws(
        () => validatePositiveInteger('abc', 'Quantity'),
        (err) => err instanceof AppError && err.statusCode === 400
      );
    });
  });

  describe('validateEnum', () => {
    const allowed = ['UNKNOWN', 'WORKING', 'GOOD', 'NOT_WORKING', 'DAMAGED'];

    it('should accept allowed enum values', () => {
      assert.equal(validateEnum('GOOD', allowed, 'condition'), 'GOOD');
      assert.equal(validateEnum('DAMAGED', allowed, 'condition'), 'DAMAGED');
    });

    it('should reject invalid enum values with 400', () => {
      assert.throws(
        () => validateEnum('BROKEN', allowed, 'condition'),
        (err) => err instanceof AppError && err.statusCode === 400
      );
      assert.throws(
        () => validateEnum('', allowed, 'condition'),
        (err) => err instanceof AppError && err.statusCode === 400
      );
    });
  });

  describe('parsePagination', () => {
    it('should parse valid pagination query parameters', () => {
      const res = parsePagination({ page: '2', limit: '10' });
      assert.deepEqual(res, { page: 2, limit: 10, skip: 10 });
    });

    it('should fallback to defaults when query params are invalid or missing', () => {
      const res = parsePagination({});
      assert.deepEqual(res, { page: 1, limit: 20, skip: 0 });

      const resInvalid = parsePagination({ page: '-1', limit: 'abc' });
      assert.deepEqual(resInvalid, { page: 1, limit: 20, skip: 0 });
    });

    it('should cap limit at maximum threshold', () => {
      const res = parsePagination({ limit: '500' }, 20, 100);
      assert.equal(res.limit, 100);
    });
  });
});
