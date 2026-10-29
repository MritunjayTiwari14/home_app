import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../../src/app.js';
import User from '../../src/models/User.js';
import Inspection from '../../src/models/Inspection.js';
import { setAuthOverride } from '../../src/config/firebase.js';
import { setCloudinaryOverride } from '../../src/config/cloudinary.js';

describe('Photo Upload & Retrieval Security Integration', () => {
  const assignedHostelId = new mongoose.Types.ObjectId();
  const unassignedHostelId = new mongoose.Types.ObjectId();
  const inspectionId = new mongoose.Types.ObjectId();
  const unassignedInspectionId = new mongoose.Types.ObjectId();
  const photoId = 'test-uuid-photo-123';

  const mockWardenUser = {
    _id: new mongoose.Types.ObjectId(),
    firebaseUid: 'warden-uid',
    role: 'WARDEN',
    assignedHostelIds: [assignedHostelId],
    isActive: true,
  };

  const mockInspection = {
    _id: inspectionId,
    hostelId: assignedHostelId,
    roomId: new mongoose.Types.ObjectId(),
    photos: [
      {
        photoId: photoId,
        publicId: 'home-management/inspections/photo-123',
        format: 'jpg',
        mimeType: 'image/jpeg',
        size: 1024,
      },
    ],
    save: async () => true,
  };

  const mockUnassignedInspection = {
    _id: unassignedInspectionId,
    hostelId: unassignedHostelId,
    roomId: new mongoose.Types.ObjectId(),
    photos: [],
    save: async () => true,
  };

  let originalUserFindOne;
  let originalInspectionFindById;

  before(() => {
    setAuthOverride({
      verifyIdToken: async (token) => {
        if (token === 'warden-token') return { uid: 'warden-uid' };
        throw new Error('Invalid token');
      },
    });

    setCloudinaryOverride({
      uploadToCloudinary: async (buffer, options) => ({
        public_id: options.publicId,
        format: 'jpg',
        bytes: buffer.length,
        secure_url: `https://res.cloudinary.com/demo/image/upload/${options.publicId}.jpg`,
      }),
      getSignedDownloadUrl: (publicId) => `https://res.cloudinary.com/demo/signed/${publicId}`,
      streamCloudinaryImage: async (publicId, options, res) => {
        res.setHeader('Content-Type', options.mimeType || 'image/jpeg');
        res.send(Buffer.from('fake-image-bytes'));
      },
    });

    originalUserFindOne = User.findOne;
    User.findOne = (query) => ({
      populate: () => Promise.resolve(mockWardenUser),
      then: (resolve) => resolve(mockWardenUser),
    });

    originalInspectionFindById = Inspection.findById;
    Inspection.findById = (id) => {
      const strId = id.toString();
      let doc = null;
      if (strId === inspectionId.toString()) doc = mockInspection;
      else if (strId === unassignedInspectionId.toString()) doc = mockUnassignedInspection;

      return {
        populate: () => ({
          populate: () => Promise.resolve(doc),
          then: (resolve) => resolve(doc),
        }),
        then: (resolve) => resolve(doc),
      };
    };
  });

  after(() => {
    setAuthOverride(null);
    setCloudinaryOverride(null);
    User.findOne = originalUserFindOne;
    Inspection.findById = originalInspectionFindById;
  });

  describe('Photo Upload Restrictions', () => {
    it('should reject non-image file uploads with 400 Bad Request', async () => {
      const res = await request(app)
        .post(`/api/inspections/${inspectionId}/photos`)
        .set('Authorization', 'Bearer warden-token')
        .attach('photos', Buffer.from('Not an image file'), 'report.txt');

      assert.equal(res.status, 400);
      assert.equal(res.body.success, false);
      assert(res.body.error.message.includes('Unsupported file type'));
    });

    it('should reject more than 5 images per upload request with 400', async () => {
      const reqBuilder = request(app)
        .post(`/api/inspections/${inspectionId}/photos`)
        .set('Authorization', 'Bearer warden-token');

      // Attach 6 files
      for (let i = 1; i <= 6; i++) {
        reqBuilder.attach('photos', Buffer.from('fake-image-content'), {
          filename: `photo${i}.jpg`,
          contentType: 'image/jpeg',
        });
      }

      const res = await reqBuilder;
      assert.equal(res.status, 400);
      assert.equal(res.body.success, false);
      assert(res.body.error.message.includes('Maximum of 5 photographs'));
    });

    it('should accept valid JPEG images within the 5 file limit', async () => {
      const res = await request(app)
        .post(`/api/inspections/${inspectionId}/photos`)
        .set('Authorization', 'Bearer warden-token')
        .attach('photos', Buffer.from('fake-valid-jpeg-bytes'), {
          filename: 'valid.jpg',
          contentType: 'image/jpeg',
        });

      assert.equal(res.status, 201);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data.uploadedCount, 1);
      assert(res.body.data.photos[0].photoId);
      assert(res.body.data.photos[0].publicId.includes(inspectionId.toString()));
    });
  });

  describe('Secure Photo Retrieval Authorization', () => {
    it('should return 403 when accessing photo for an unassigned hostel inspection', async () => {
      const res = await request(app)
        .get(`/api/inspections/${unassignedInspectionId}/photos/${photoId}`)
        .set('Authorization', 'Bearer warden-token');

      assert.equal(res.status, 403);
      assert.equal(res.body.success, false);
      assert(res.body.error.message.includes('Access denied'));
    });

    it('should stream the image buffer after authorization for an assigned hostel', async () => {
      const res = await request(app)
        .get(`/api/inspections/${inspectionId}/photos/${photoId}`)
        .set('Authorization', 'Bearer warden-token');

      assert.equal(res.status, 200);
      assert.equal(res.headers['content-type'], 'image/jpeg');
    });

    it('should provide a short-lived signed URL if json format is requested', async () => {
      const res = await request(app)
        .get(`/api/inspections/${inspectionId}/photos/${photoId}?format=json`)
        .set('Authorization', 'Bearer warden-token');

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert(res.body.data.signedUrl.includes('https://res.cloudinary.com'));
      assert.equal(res.body.data.expiresInSeconds, 300);
    });
  });
});
