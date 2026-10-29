import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../../src/app.js';
import User from '../../src/models/User.js';
import { setAuthOverride } from '../../src/config/firebase.js';

describe('General API & Health Endpoint Integration', () => {
  let originalUserFindOne;

  before(() => {
    setAuthOverride({
      verifyIdToken: async (token) => {
        if (token === 'admin-token') return { uid: 'admin-uid' };
        throw new Error('Invalid token');
      },
    });

    originalUserFindOne = User.findOne;
    User.findOne = (query) => {
      const mockAdmin = {
        firebaseUid: 'admin-uid',
        role: 'HOSTEL_ADMIN',
        isActive: true,
      };
      return {
        populate: () => Promise.resolve(mockAdmin),
        then: (resolve) => resolve(mockAdmin),
      };
    };
  });

  after(() => {
    setAuthOverride(null);
    User.findOne = originalUserFindOne;
  });

  it('GET /api/health should return 200 without exposing sensitive environment data', async () => {
    const res = await request(app).get('/api/health');

    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'healthy');
    assert.equal(typeof res.body.uptime, 'number');
    assert.equal(typeof res.body.timestamp, 'string');

    // Ensure no secrets leaked
    assert.equal(res.body.mongodb, undefined);
    assert.equal(res.body.firebase, undefined);
    assert.equal(res.body.cloudinary, undefined);
    assert.equal(res.body.env, undefined);
  });

  it('GET /api/unknown-endpoint should return 404 with structured error', async () => {
    const res = await request(app).get('/api/does-not-exist');

    assert.equal(res.status, 404);
    assert.equal(res.body.success, false);
    assert.equal(res.body.error.code, 'ROUTE_NOT_FOUND');
  });

  it('GET /api/hostels/invalid-hex-id should return 400 Bad Request for malformed ObjectId', async () => {
    const res = await request(app)
      .get('/api/hostels/not-a-valid-id')
      .set('Authorization', 'Bearer admin-token');

    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
    assert(res.body.error.message.includes('Invalid Hostel ID format'));
  });
});
