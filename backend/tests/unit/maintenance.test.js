import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAINTENANCE_STATUSES,
  VALID_STATUS_TRANSITIONS,
} from '../../src/models/MaintenanceRequest.js';

describe('Maintenance Request Status Machine', () => {
  it('should define all 4 standard statuses', () => {
    assert.deepEqual(MAINTENANCE_STATUSES, ['PENDING', 'APPROVED', 'REJECTED', 'COMPLETED']);
  });

  it('should allow valid transitions from PENDING', () => {
    const transitions = VALID_STATUS_TRANSITIONS.PENDING;
    assert.equal(transitions.includes('APPROVED'), true);
    assert.equal(transitions.includes('REJECTED'), true);
    assert.equal(transitions.includes('COMPLETED'), false);
  });

  it('should allow valid transitions from APPROVED', () => {
    const transitions = VALID_STATUS_TRANSITIONS.APPROVED;
    assert.equal(transitions.includes('COMPLETED'), true);
    assert.equal(transitions.includes('REJECTED'), true);
    assert.equal(transitions.includes('PENDING'), false);
  });

  it('should treat REJECTED and COMPLETED as terminal states with no transitions', () => {
    assert.deepEqual(VALID_STATUS_TRANSITIONS.REJECTED, []);
    assert.deepEqual(VALID_STATUS_TRANSITIONS.COMPLETED, []);
  });
});
