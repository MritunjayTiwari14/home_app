import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../../src/app.js';
import User from '../../src/models/User.js';
import Hostel from '../../src/models/Hostel.js';
import Room from '../../src/models/Room.js';
import { setAuthOverride } from '../../src/config/firebase.js';

describe('Authentication & Role Authorization Middleware Integration', () => {
  const adminHostelId = new mongoose.Types.ObjectId();
  const assignedHostelId = new mongoose.Types.ObjectId();
  const unassignedHostelId = new mongoose.Types.ObjectId();

  const mockAdminUser = {
    _id: new mongoose.Types.ObjectId(),
    firebaseUid: 'admin-uid',
    role: 'HOSTEL_ADMIN',
    assignedHostelIds: [],
    isActive: true,
  };

  const mockWardenUser = {
    _id: new mongoose.Types.ObjectId(),
    firebaseUid: 'warden-uid',
    role: 'WARDEN',
    assignedHostelIds: [assignedHostelId],
    isActive: true,
  };

  const mockInactiveUser = {
    _id: new mongoose.Types.ObjectId(),
    firebaseUid: 'inactive-uid',
    role: 'WARDEN',
    assignedHostelIds: [],
    isActive: false,
  };

  let originalUserFindOne;
  let originalUserFindById;
  let originalHostelFindById;

  before(() => {
    // Inject mock Firebase Auth
    setAuthOverride({
      verifyIdToken: async (token) => {
        if (token === 'admin-token') return { uid: 'admin-uid' };
        if (token === 'warden-token') return { uid: 'warden-uid' };
        if (token === 'inactive-token') return { uid: 'inactive-uid' };
        if (token === 'unregistered-token') return { uid: 'unregistered-uid' };
        throw new Error('Firebase ID token is invalid or expired.');
      },
      getUser: async (uid) => {
        if (uid === 'valid-firebase-uid') {
          return { uid, email: 'staff@iittp.ac.in', displayName: 'Staff Member' };
        }
        throw new Error('User not found.');
      },
    });

    // Mock User.findOne & User.findById
    originalUserFindOne = User.findOne;
    originalUserFindById = User.findById;
    User.findOne = (query) => {
      let resolvedUser = null;
      if (query.firebaseUid === 'admin-uid') resolvedUser = mockAdminUser;
      else if (query.firebaseUid === 'warden-uid') resolvedUser = mockWardenUser;
      else if (query.firebaseUid === 'inactive-uid') resolvedUser = mockInactiveUser;
      else if (query.firebaseUid === 'unregistered-uid') resolvedUser = null;

      return {
        populate: () => Promise.resolve(resolvedUser),
        then: (resolve) => resolve(resolvedUser),
      };
    };
    User.findById = (id) => {
      let resolvedUser = null;
      if (String(id) === String(mockAdminUser._id)) resolvedUser = mockAdminUser;
      else if (String(id) === String(mockWardenUser._id)) resolvedUser = mockWardenUser;
      return {
        populate: () => Promise.resolve(resolvedUser),
        then: (resolve) => resolve(resolvedUser),
      };
    };
  });

  after(() => {
    setAuthOverride(null);
    User.findOne = originalUserFindOne;
    User.findById = originalUserFindById;
  });

  describe('Authentication Enforcement', () => {
    it('should return 401 when Authorization header is missing', async () => {
      const res = await request(app).get('/api/hostels');
      assert.equal(res.status, 401);
      assert.equal(res.body.success, false);
      assert.equal(res.body.error.code, 'UNAUTHORIZED');
    });

    it('should return 401 when Authorization header is not Bearer', async () => {
      const res = await request(app)
        .get('/api/hostels')
        .set('Authorization', 'Basic 123456');

      assert.equal(res.status, 401);
      assert.equal(res.body.success, false);
      assert.equal(res.body.error.code, 'UNAUTHORIZED');
    });

    it('should return 401 when token is invalid or expired', async () => {
      const res = await request(app)
        .get('/api/hostels')
        .set('Authorization', 'Bearer invalid-token');

      assert.equal(res.status, 401);
      assert.equal(res.body.success, false);
      assert.equal(res.body.error.code, 'INVALID_TOKEN');
    });

    it('should return 403 when user is not registered in MongoDB profile registry', async () => {
      const res = await request(app)
        .get('/api/hostels')
        .set('Authorization', 'Bearer unregistered-token');

      assert.equal(res.status, 403);
      assert.equal(res.body.success, false);
      assert.equal(res.body.error.code, 'PROFILE_NOT_FOUND');
    });

    it('should return 403 when user account is inactive', async () => {
      const res = await request(app)
        .get('/api/hostels')
        .set('Authorization', 'Bearer inactive-token');

      assert.equal(res.status, 403);
      assert.equal(res.body.success, false);
      assert.equal(res.body.error.code, 'USER_INACTIVE');
    });
  });

  describe('Role-Based Authorization', () => {
    it('should reject non-admin (WARDEN) from creating a hostel with 403', async () => {
      const res = await request(app)
        .post('/api/hostels')
        .set('Authorization', 'Bearer warden-token')
        .send({ name: 'New Block' });

      assert.equal(res.status, 403);
      assert.equal(res.body.success, false);
      assert.equal(res.body.error.code, 'FORBIDDEN');
    });

    it('should reject non-admin (WARDEN) from accessing reports with 403', async () => {
      const res = await request(app)
        .get('/api/reports/maintenance')
        .set('Authorization', 'Bearer warden-token');

      assert.equal(res.status, 403);
      assert.equal(res.body.success, false);
      assert.equal(res.body.error.code, 'FORBIDDEN');
    });

    it('should reject non-admin (WARDEN) from user management with 403', async () => {
      const res = await request(app)
        .get('/api/users')
        .set('Authorization', 'Bearer warden-token');

      assert.equal(res.status, 403);
      assert.equal(res.body.success, false);
      assert.equal(res.body.error.code, 'FORBIDDEN');
    });

    it('should allow non-admin (WARDEN) to access GET /api/users/me and retrieve profile', async () => {
      const res = await request(app)
        .get('/api/users/me')
        .set('Authorization', 'Bearer warden-token');

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data.user.role, 'WARDEN');
      assert.equal(res.body.data.user.firebaseUid, 'warden-uid');
    });
  });

  describe('Hostel-Level Permission Boundaries', () => {
    it('should return 403 when Warden attempts to access an unassigned hostel', async () => {
      const res = await request(app)
        .get(`/api/hostels/${unassignedHostelId}`)
        .set('Authorization', 'Bearer warden-token');

      assert.equal(res.status, 403);
      assert.equal(res.body.success, false);
      assert(res.body.error.message.includes('Access denied'));
    });
  });
});
