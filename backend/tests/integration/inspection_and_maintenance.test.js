import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../../src/app.js';
import User from '../../src/models/User.js';
import Room from '../../src/models/Room.js';
import Asset from '../../src/models/Asset.js';
import Inspection from '../../src/models/Inspection.js';
import MaintenanceRequest from '../../src/models/MaintenanceRequest.js';
import { setAuthOverride } from '../../src/config/firebase.js';

describe('Inspection Flow & Maintenance Status Lifecycle Integration', () => {
  const hostelId = new mongoose.Types.ObjectId();
  const roomId = new mongoose.Types.ObjectId();
  const assetFanId = new mongoose.Types.ObjectId();
  const assetLightId = new mongoose.Types.ObjectId();
  const requestId = new mongoose.Types.ObjectId();

  const mockAdminUser = {
    _id: new mongoose.Types.ObjectId(),
    firebaseUid: 'admin-uid',
    role: 'HOSTEL_ADMIN',
    assignedHostelIds: [],
    isActive: true,
  };

  const mockRoom = {
    _id: roomId,
    hostelId: hostelId,
    roomNumber: '101',
    isActive: true,
  };

  const mockAssets = [
    { _id: assetFanId, roomId, hostelId, name: 'fan', quantity: 1, condition: 'WORKING', isActive: true },
    { _id: assetLightId, roomId, hostelId, name: 'light', quantity: 2, condition: 'WORKING', isActive: true },
  ];

  let currentMaintenanceRequest = {
    _id: requestId,
    hostelId,
    roomId,
    assetId: assetFanId,
    description: 'Checkout inspection: flagged as DAMAGED',
    status: 'PENDING',
    reportedByUid: 'admin-uid',
    save: async function () {
      return this;
    },
  };

  let originalUserFindOne;
  let originalRoomFindById;
  let originalAssetFind;
  let originalAssetFindByIdAndUpdate;
  let originalInspectionCreate;
  let originalMaintenanceCreate;
  let originalMaintenanceFindById;

  before(() => {
    setAuthOverride({
      verifyIdToken: async (token) => {
        if (token === 'admin-token') return { uid: 'admin-uid' };
        throw new Error('Invalid token');
      },
    });

    originalUserFindOne = User.findOne;
    User.findOne = () => ({
      populate: () => Promise.resolve(mockAdminUser),
      then: (resolve) => resolve(mockAdminUser),
    });

    originalRoomFindById = Room.findById;
    Room.findById = () => ({
      populate: () => Promise.resolve(mockRoom),
      then: (resolve) => resolve(mockRoom),
    });

    originalAssetFind = Asset.find;
    Asset.find = () => Promise.resolve(mockAssets);

    originalAssetFindByIdAndUpdate = Asset.findByIdAndUpdate;
    Asset.findByIdAndUpdate = () => Promise.resolve({});

    originalInspectionCreate = Inspection.create;
    Inspection.create = (docs) => Promise.resolve(docs.map((d) => ({ ...d, _id: new mongoose.Types.ObjectId() })));

    originalMaintenanceCreate = MaintenanceRequest.create;
    MaintenanceRequest.create = (docs) => Promise.resolve(docs.map((d) => ({ ...d, _id: new mongoose.Types.ObjectId() })));

    originalMaintenanceFindById = MaintenanceRequest.findById;
    MaintenanceRequest.findById = (id) => ({
      populate: () => ({
        populate: () => ({
          populate: () => ({
            populate: () => Promise.resolve(currentMaintenanceRequest),
            then: (resolve) => resolve(currentMaintenanceRequest),
          }),
          then: (resolve) => resolve(currentMaintenanceRequest),
        }),
        then: (resolve) => resolve(currentMaintenanceRequest),
      }),
      then: (resolve) => resolve(currentMaintenanceRequest),
    });
  });

  after(() => {
    setAuthOverride(null);
    User.findOne = originalUserFindOne;
    Room.findById = originalRoomFindById;
    Asset.find = originalAssetFind;
    Asset.findByIdAndUpdate = originalAssetFindByIdAndUpdate;
    Inspection.create = originalInspectionCreate;
    MaintenanceRequest.create = originalMaintenanceCreate;
    MaintenanceRequest.findById = originalMaintenanceFindById;
  });

  describe('Inspection Creation & Automatic Maintenance Request Trigger', () => {
    it('should create an inspection and trigger a maintenance request for DAMAGED asset', async () => {
      const payload = {
        hostelId: hostelId.toString(),
        roomId: roomId.toString(),
        checklist: [
          { assetId: assetFanId.toString(), observedCondition: 'DAMAGED', note: 'Blades bent' },
          { assetId: assetLightId.toString(), observedCondition: 'GOOD' },
        ],
      };

      const res = await request(app)
        .post('/api/inspections')
        .set('Authorization', 'Bearer admin-token')
        .send(payload);

      assert.equal(res.status, 201);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data.inspection.result, 'FAIL');
      assert.equal(res.body.data.maintenanceRequestsCreated.length, 1);
      assert.equal(res.body.data.maintenanceRequestsCreated[0].status, 'PENDING');
      assert(res.body.data.maintenanceRequestsCreated[0].description.includes('DAMAGED'));
    });

    it('should create an inspection preserving student and security signatures', async () => {
      const payload = {
        hostelId: hostelId.toString(),
        roomId: roomId.toString(),
        checklist: [
          { assetId: assetFanId.toString(), observedCondition: 'GOOD' },
          { assetId: assetLightId.toString(), observedCondition: 'GOOD' },
        ],
        studentSignature: 'https://res.cloudinary.com/demo/image/upload/signatures/student123.png',
        securitySignature: 'https://res.cloudinary.com/demo/image/upload/signatures/security123.png',
      };

      const res = await request(app)
        .post('/api/inspections')
        .set('Authorization', 'Bearer admin-token')
        .send(payload);

      assert.equal(res.status, 201);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data.inspection.result, 'PASS');
      assert.equal(res.body.data.inspection.studentSignature, payload.studentSignature);
      assert.equal(res.body.data.inspection.securitySignature, payload.securitySignature);
    });
  });

  describe('Maintenance Request Status Updates and Validation', () => {
    it('should allow valid transition from PENDING to APPROVED', async () => {
      currentMaintenanceRequest.status = 'PENDING';

      const res = await request(app)
        .patch(`/api/maintenance-requests/${requestId}`)
        .set('Authorization', 'Bearer admin-token')
        .send({ status: 'APPROVED' });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data.maintenanceRequest.status, 'APPROVED');
    });

    it('should reject invalid transition from APPROVED to PENDING with 400', async () => {
      currentMaintenanceRequest.status = 'APPROVED';

      const res = await request(app)
        .patch(`/api/maintenance-requests/${requestId}`)
        .set('Authorization', 'Bearer admin-token')
        .send({ status: 'PENDING' });

      assert.equal(res.status, 400);
      assert.equal(res.body.success, false);
      assert(res.body.error.message.includes('Invalid status transition'));
    });

    it('should allow valid transition from APPROVED to COMPLETED', async () => {
      currentMaintenanceRequest.status = 'APPROVED';

      const res = await request(app)
        .patch(`/api/maintenance-requests/${requestId}`)
        .set('Authorization', 'Bearer admin-token')
        .send({ status: 'COMPLETED' });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data.maintenanceRequest.status, 'COMPLETED');
    });
  });
});
