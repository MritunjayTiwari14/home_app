import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../../src/app.js';
import User from '../../src/models/User.js';
import Hostel from '../../src/models/Hostel.js';
import Room from '../../src/models/Room.js';
import Asset from '../../src/models/Asset.js';
import MaintenanceRequest from '../../src/models/MaintenanceRequest.js';
import { setAuthOverride } from '../../src/config/firebase.js';

describe('Reports & User Management Endpoints Integration', () => {
  const hostelId = new mongoose.Types.ObjectId();
  const roomId = new mongoose.Types.ObjectId();

  const mockAdminUser = {
    _id: new mongoose.Types.ObjectId(),
    firebaseUid: 'admin-uid',
    role: 'HOSTEL_ADMIN',
    assignedHostelIds: [],
    isActive: true,
  };

  const mockHostel = {
    _id: hostelId,
    name: 'Ganga Hostel',
    hostelId: 'BH-1',
    isActive: true,
  };

  const mockRoom = {
    _id: roomId,
    hostelId: mockHostel,
    roomNumber: '202',
    assignedStudentIds: ['cs21b001'],
    isActive: true,
  };

  const mockAssets = [
    { name: 'fan', quantity: 2, condition: 'WORKING', roomId },
    { name: 'light', quantity: 4, condition: 'GOOD', roomId },
  ];

  let originalUserFindOne;
  let originalUserFind;
  let originalUserCount;
  let originalUserCreate;
  let originalHostelFindById;
  let originalRoomFindById;
  let originalRoomCount;
  let originalAssetFind;
  let originalAssetAggregate;
  let originalMaintenanceAggregate;
  let originalMaintenanceFind;
  let originalMaintenanceCount;

  before(() => {
    setAuthOverride({
      verifyIdToken: async (token) => {
        if (token === 'admin-token') return { uid: 'admin-uid' };
        throw new Error('Invalid token');
      },
      getUser: async (uid) => {
        if (uid === 'new-firebase-uid') {
          return { uid, email: 'warden@iittp.ac.in', displayName: 'Prof. Sharma' };
        }
        throw new Error('User not found in Firebase Authentication.');
      },
    });

    originalUserFindOne = User.findOne;
    User.findOne = (query) => {
      if (query?.firebaseUid === 'new-firebase-uid') return Promise.resolve(null);
      return {
        populate: () => Promise.resolve(mockAdminUser),
        then: (resolve) => resolve(mockAdminUser),
      };
    };

    originalUserFind = User.find;
    User.find = () => ({
      populate: () => ({
        sort: () => ({
          skip: () => ({
            limit: () => Promise.resolve([mockAdminUser]),
          }),
        }),
      }),
    });

    originalUserCount = User.countDocuments;
    User.countDocuments = () => Promise.resolve(1);

    originalUserCreate = User.create;
    User.create = (doc) => Promise.resolve({ ...doc, _id: new mongoose.Types.ObjectId() });

    originalHostelFindById = Hostel.findById;
    Hostel.findById = () => Promise.resolve(mockHostel);

    originalRoomFindById = Room.findById;
    Room.findById = () => ({
      populate: () => Promise.resolve(mockRoom),
      then: (resolve) => resolve(mockRoom),
    });

    originalRoomCount = Room.countDocuments;
    Room.countDocuments = () => Promise.resolve(50);

    originalAssetFind = Asset.find;
    Asset.find = () => ({
      sort: () => Promise.resolve(mockAssets),
    });

    originalAssetAggregate = Asset.aggregate;
    Asset.aggregate = () =>
      Promise.resolve([
        { _id: 'WORKING', recordCount: 1, physicalQuantity: 2 },
        { _id: 'GOOD', recordCount: 1, physicalQuantity: 4 },
      ]);

    originalMaintenanceAggregate = MaintenanceRequest.aggregate;
    MaintenanceRequest.aggregate = () =>
      Promise.resolve([
        { _id: 'PENDING', count: 2 },
        { _id: 'APPROVED', count: 1 },
      ]);

    originalMaintenanceFind = MaintenanceRequest.find;
    MaintenanceRequest.find = () => ({
      populate: () => ({
        populate: () => ({
          populate: () => ({
            sort: () => ({
              skip: () => ({
                limit: () => Promise.resolve([]),
              }),
            }),
          }),
        }),
      }),
    });

    originalMaintenanceCount = MaintenanceRequest.countDocuments;
    MaintenanceRequest.countDocuments = () => Promise.resolve(3);
  });

  after(() => {
    setAuthOverride(null);
    User.findOne = originalUserFindOne;
    User.find = originalUserFind;
    User.countDocuments = originalUserCount;
    User.create = originalUserCreate;
    Hostel.findById = originalHostelFindById;
    Room.findById = originalRoomFindById;
    Room.countDocuments = originalRoomCount;
    Asset.find = originalAssetFind;
    Asset.aggregate = originalAssetAggregate;
    MaintenanceRequest.aggregate = originalMaintenanceAggregate;
    MaintenanceRequest.find = originalMaintenanceFind;
    MaintenanceRequest.countDocuments = originalMaintenanceCount;
  });

  describe('Report Endpoints', () => {
    it('GET /api/reports/rooms/:roomId/assets returns room inventory summary', async () => {
      const res = await request(app)
        .get(`/api/reports/rooms/${roomId}/assets`)
        .set('Authorization', 'Bearer admin-token');

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data.room.roomNumber, '202');
      assert.equal(res.body.data.summary.totalAssetRecords, 2);
      assert.equal(res.body.data.summary.totalPhysicalQuantity, 6);
      assert.equal(res.body.data.summary.conditionBreakdown.WORKING, 2);
      assert.equal(res.body.data.summary.conditionBreakdown.GOOD, 4);
    });

    it('GET /api/reports/hostels/:hostelId/inventory returns hostel inventory counts', async () => {
      const res = await request(app)
        .get(`/api/reports/hostels/${hostelId}/inventory`)
        .set('Authorization', 'Bearer admin-token');

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data.hostel.name, 'Ganga Hostel');
      assert.equal(res.body.data.inventorySummary.totalRooms, 50);
      assert.equal(res.body.data.inventorySummary.totalAssetRecords, 2);
      assert.equal(res.body.data.inventorySummary.totalPhysicalAssetQuantity, 6);
    });

    it('GET /api/reports/maintenance returns maintenance breakdown', async () => {
      const res = await request(app)
        .get('/api/reports/maintenance')
        .set('Authorization', 'Bearer admin-token');

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data.summary.totalRequests, 3);
      assert.equal(res.body.data.summary.byStatus.PENDING, 2);
      assert.equal(res.body.data.summary.byStatus.APPROVED, 1);
    });
  });

  describe('User Management Endpoints', () => {
    it('GET /api/users returns list of users for Admin', async () => {
      const res = await request(app)
        .get('/api/users')
        .set('Authorization', 'Bearer admin-token');

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data.users.length, 1);
    });

    it('POST /api/users successfully registers verified Firebase UID', async () => {
      const res = await request(app)
        .post('/api/users')
        .set('Authorization', 'Bearer admin-token')
        .send({
          firebaseUid: 'new-firebase-uid',
          role: 'WARDEN',
        });

      assert.equal(res.status, 201);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data.user.firebaseUid, 'new-firebase-uid');
      assert.equal(res.body.data.user.role, 'WARDEN');
    });

    it('POST /api/users rejects unverified Firebase UID with 400', async () => {
      const res = await request(app)
        .post('/api/users')
        .set('Authorization', 'Bearer admin-token')
        .send({
          firebaseUid: 'unregistered-uid',
          role: 'SECURITY',
        });

      assert.equal(res.status, 400);
      assert.equal(res.body.success, false);
      assert(res.body.error.message.includes('Firebase account verification failed'));
    });
  });
});
