import express from 'express';
import crypto from 'crypto';
import Inspection from '../models/Inspection.js';
import Room from '../models/Room.js';
import Asset from '../models/Asset.js';
import MaintenanceRequest from '../models/MaintenanceRequest.js';
import { authenticate } from '../middleware/authenticate.js';
import { requireRole, userHasHostelAccess } from '../middleware/authorize.js';
import { uploadPhotos, uploadSignatures } from '../middleware/upload.js';
import {
  assertValidObjectId,
  parsePagination,
  AppError,
} from '../utils/validation.js';
import { validateAndProcessChecklist } from '../utils/inspection.js';
import { runInTransaction } from '../config/mongodb.js';
import {
  uploadToCloudinary,
  streamCloudinaryImage,
  getSignedDownloadUrl,
} from '../config/cloudinary.js';

const router = express.Router();

router.use(authenticate);

/**
 * POST /api/inspections
 * Conduct and submit a room checkout inspection
 * (HOSTEL_ADMIN, WARDEN, SECURITY)
 */
router.post(
  '/',
  requireRole('HOSTEL_ADMIN', 'WARDEN', 'SECURITY'),
  async (req, res, next) => {
    try {
      const {
        hostelId,
        roomId,
        inspectionType = 'CHECK_OUT',
        checklist,
        studentSignature,
        securitySignature,
        inspectionSignature,
      } = req.body;

      if (!hostelId) {
        throw new AppError('Hostel ID is required.', 400);
      }
      if (!roomId) {
        throw new AppError('Room ID is required.', 400);
      }

      assertValidObjectId(hostelId, 'Hostel ID');
      assertValidObjectId(roomId, 'Room ID');

      // Verify room exists and belongs to specified hostel
      const room = await Room.findById(roomId);
      if (!room) {
        throw new AppError('Room not found.', 404);
      }

      if (room.hostelId.toString() !== hostelId.toString()) {
        throw new AppError('Room does not belong to the specified hostel.', 400);
      }

      // Verify user has hostel permissions
      if (!userHasHostelAccess(req.user, room.hostelId)) {
        throw new AppError('Access denied. You do not have permission to inspect this hostel.', 403);
      }

      // Fetch all active assets in the room
      const activeAssets = await Asset.find({ roomId: room._id, isActive: true });

      // Validate checklist and compute server-authoritative result
      const { validatedChecklist, result, flaggedAssets } = validateAndProcessChecklist(
        checklist,
        activeAssets
      );

      // Execute within transaction (with fallback for non-replica-set deployments)
      const executionResult = await runInTransaction(async (session) => {
        const sessionOption = session ? { session } : {};

        // 1. Create inspection record
        const inspectionDocs = await Inspection.create(
          [
            {
              hostelId: room.hostelId,
              roomId: room._id,
              inspectionType,
              performedByUid: req.user.firebaseUid,
              checklist: validatedChecklist,
              result,
              photos: [],
              studentSignature: studentSignature ? String(studentSignature).trim() : null,
              securitySignature: securitySignature ? String(securitySignature).trim() : null,
              inspectionSignature: inspectionSignature ? String(inspectionSignature).trim() : null,
              inspectedAt: new Date(),
            },
          ],
          sessionOption
        );
        const inspection = inspectionDocs[0];

        // 2. Update current asset conditions in inventory to reflect observations
        for (const item of validatedChecklist) {
          await Asset.findByIdAndUpdate(
            item.assetId,
            { condition: item.observedCondition },
            sessionOption
          );
        }

        // 3. Automatically spawn maintenance requests for damaged or non-working assets
        const createdMaintenanceRequests = [];
        const seenFlaggedAssetIds = new Set();

        for (const flagged of flaggedAssets) {
          const strId = flagged.assetId.toString();
          if (seenFlaggedAssetIds.has(strId)) continue; // Prevent duplicates within same inspection
          seenFlaggedAssetIds.add(strId);

          const issueDescription = `Checkout inspection: flagged as ${flagged.observedCondition}${
            flagged.note ? ' - ' + flagged.note : ''
          }`;

          const requestDocs = await MaintenanceRequest.create(
            [
              {
                hostelId: room.hostelId,
                roomId: room._id,
                assetId: flagged.assetId,
                inspectionId: inspection._id,
                description: issueDescription,
                status: 'PENDING',
                reportedByUid: req.user.firebaseUid,
              },
            ],
            sessionOption
          );

          createdMaintenanceRequests.push(requestDocs[0]);
        }

        return {
          inspection,
          createdMaintenanceRequests,
        };
      });

      res.status(201).json({
        success: true,
        data: {
          inspection: executionResult.inspection,
          maintenanceRequestsCreated: executionResult.createdMaintenanceRequests,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/inspections
 * List checkout inspections
 */
router.get('/', async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const filter = {};

    // Enforce assigned hostel restrictions for staff
    if (req.user.role !== 'HOSTEL_ADMIN') {
      if (req.query.hostelId) {
        assertValidObjectId(req.query.hostelId, 'Hostel ID');
        if (!userHasHostelAccess(req.user, req.query.hostelId)) {
          throw new AppError('Access denied. You do not have permission for this hostel.', 403);
        }
        filter.hostelId = req.query.hostelId;
      } else {
        filter.hostelId = { $in: req.user.assignedHostelIds || [] };
      }
    } else if (req.query.hostelId) {
      assertValidObjectId(req.query.hostelId, 'Hostel ID');
      filter.hostelId = req.query.hostelId;
    }

    if (req.query.roomId) {
      assertValidObjectId(req.query.roomId, 'Room ID');
      filter.roomId = req.query.roomId;
    }

    if (req.query.result) {
      if (!['PASS', 'FAIL'].includes(req.query.result)) {
        throw new AppError("Filter 'result' must be either 'PASS' or 'FAIL'.", 400);
      }
      filter.result = req.query.result;
    }

    const [inspections, total] = await Promise.all([
      Inspection.find(filter)
        .populate('hostelId', 'name hostelId')
        .populate('roomId', 'roomNumber')
        .sort({ inspectedAt: -1 })
        .skip(skip)
        .limit(limit),
      Inspection.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: {
        inspections,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit) || 1,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/inspections/:inspectionId
 * Retrieve inspection details
 */
router.get('/:inspectionId', async (req, res, next) => {
  try {
    const { inspectionId } = req.params;
    assertValidObjectId(inspectionId, 'Inspection ID');

    const inspection = await Inspection.findById(inspectionId)
      .populate('hostelId', 'name hostelId')
      .populate('roomId', 'roomNumber');

    if (!inspection) {
      throw new AppError('Inspection not found.', 404);
    }

    const hostelId = inspection.hostelId?._id || inspection.hostelId;
    if (!userHasHostelAccess(req.user, hostelId)) {
      throw new AppError('Access denied. You do not have permission for this hostel.', 403);
    }

    res.json({
      success: true,
      data: {
        inspection,
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/inspections/:inspectionId/photos
 * Upload inspection photographs (Multer memoryStorage -> Cloudinary)
 */
router.post(
  '/:inspectionId/photos',
  (req, res, next) => {
    // Handle Multer upload errors gracefully in the pipeline
    uploadPhotos(req, res, (err) => {
      if (err) return next(err);
      next();
    });
  },
  async (req, res, next) => {
    try {
      const { inspectionId } = req.params;
      assertValidObjectId(inspectionId, 'Inspection ID');

      const inspection = await Inspection.findById(inspectionId);
      if (!inspection) {
        throw new AppError('Inspection not found. Cannot upload photos for nonexistent inspection.', 404);
      }

      if (!userHasHostelAccess(req.user, inspection.hostelId)) {
        throw new AppError('Access denied. You do not have permission for this hostel.', 403);
      }

      if (!req.files || req.files.length === 0) {
        throw new AppError('No photos provided. Please upload at least one image file under field name "photos".', 400);
      }

      const uploadedPhotoRecords = [];
      const uploadFolder = `${process.env.CLOUDINARY_FOLDER || 'home-management'}/inspections/${inspection._id}`;

      // Upload files sequentially or concurrently to Cloudinary
      for (const file of req.files) {
        const photoId = crypto.randomUUID();
        const publicId = `${uploadFolder}/${photoId}`;

        const uploadResult = await uploadToCloudinary(file.buffer, {
          publicId,
          type: 'authenticated', // Secure/authenticated storage in Cloudinary
        });

        const photoRecord = {
          photoId,
          inspectionId: inspection._id,
          publicId: uploadResult.public_id,
          format: uploadResult.format,
          mimeType: file.mimetype,
          size: uploadResult.bytes || file.size,
          uploadedByUid: req.user.firebaseUid,
          uploadedAt: new Date(),
          secureUrl: uploadResult.secure_url,
        };

        uploadedPhotoRecords.push(photoRecord);
      }

      // Add uploaded photo records to inspection in MongoDB
      inspection.photos.push(...uploadedPhotoRecords);
      await inspection.save();

      res.status(201).json({
        success: true,
        data: {
          uploadedCount: uploadedPhotoRecords.length,
          photos: uploadedPhotoRecords,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/inspections/:inspectionId/photos/:photoId
 * Securely retrieve or stream inspection photograph
 */
router.get('/:inspectionId/photos/:photoId', async (req, res, next) => {
  try {
    const { inspectionId, photoId } = req.params;
    assertValidObjectId(inspectionId, 'Inspection ID');

    const inspection = await Inspection.findById(inspectionId);
    if (!inspection) {
      throw new AppError('Inspection not found.', 404);
    }

    if (!userHasHostelAccess(req.user, inspection.hostelId)) {
      throw new AppError('Access denied. You do not have permission for this hostel.', 403);
    }

    const photo = inspection.photos.find((p) => p.photoId === photoId);
    if (!photo) {
      throw new AppError('Photo not found for this inspection.', 404);
    }

    // If client requested JSON with short-lived signed URL
    if (req.query.format === 'json') {
      const signedUrl = getSignedDownloadUrl(photo.publicId, {
        format: photo.format,
        type: 'authenticated',
        expiresInSeconds: 300,
      });

      return res.json({
        success: true,
        data: {
          photoId: photo.photoId,
          format: photo.format,
          mimeType: photo.mimeType,
          size: photo.size,
          signedUrl,
          expiresInSeconds: 300,
        },
      });
    }

    // If client requested 302 redirect to signed URL
    if (req.query.redirect === 'true') {
      const signedUrl = getSignedDownloadUrl(photo.publicId, {
        format: photo.format,
        type: 'authenticated',
        expiresInSeconds: 300,
      });
      return res.redirect(signedUrl);
    }

    // Default: Stream the image buffer directly through the backend
    await streamCloudinaryImage(
      photo.publicId,
      {
        format: photo.format,
        mimeType: photo.mimeType,
        type: 'authenticated',
      },
      res
    );
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/inspections/:inspectionId/signatures
 * Upload signature image(s) for an inspection
 */
router.post(
  '/:inspectionId/signatures',
  (req, res, next) => {
    uploadSignatures(req, res, (err) => {
      if (err) return next(err);
      next();
    });
  },
  async (req, res, next) => {
    try {
      const { inspectionId } = req.params;
      assertValidObjectId(inspectionId, 'Inspection ID');

      const inspection = await Inspection.findById(inspectionId);
      if (!inspection) {
        throw new AppError('Inspection not found.', 404);
      }

      if (!userHasHostelAccess(req.user, inspection.hostelId)) {
        throw new AppError('Access denied. You do not have permission for this hostel.', 403);
      }

      const files = req.files || {};
      const body = req.body || {};

      // Handle student signature (file or base64 / URL string)
      if (files.studentSignature && files.studentSignature[0]) {
        const file = files.studentSignature[0];
        const publicId = `${process.env.CLOUDINARY_FOLDER || 'home-management'}/inspections/${inspection._id}/signatures/student_${crypto.randomUUID()}`;
        const result = await uploadToCloudinary(file.buffer, { publicId, type: 'authenticated' });
        inspection.studentSignature = result.secure_url || publicId;
      } else if (body.studentSignature) {
        inspection.studentSignature = String(body.studentSignature).trim();
      }

      // Handle security signature (file or base64 / URL string)
      if (files.securitySignature && files.securitySignature[0]) {
        const file = files.securitySignature[0];
        const publicId = `${process.env.CLOUDINARY_FOLDER || 'home-management'}/inspections/${inspection._id}/signatures/security_${crypto.randomUUID()}`;
        const result = await uploadToCloudinary(file.buffer, { publicId, type: 'authenticated' });
        inspection.securitySignature = result.secure_url || publicId;
      } else if (body.securitySignature) {
        inspection.securitySignature = String(body.securitySignature).trim();
      }

      // Handle generic inspectionSignature or signature field
      const genericFile = (files.signature && files.signature[0]) || (files.inspectionSignature && files.inspectionSignature[0]);
      if (genericFile) {
        const publicId = `${process.env.CLOUDINARY_FOLDER || 'home-management'}/inspections/${inspection._id}/signatures/inspection_${crypto.randomUUID()}`;
        const result = await uploadToCloudinary(genericFile.buffer, { publicId, type: 'authenticated' });
        inspection.inspectionSignature = result.secure_url || publicId;
      } else if (body.inspectionSignature || body.signature) {
        inspection.inspectionSignature = String(body.inspectionSignature || body.signature).trim();
      }

      await inspection.save();

      res.status(200).json({
        success: true,
        data: {
          inspectionId: inspection._id,
          studentSignature: inspection.studentSignature,
          securitySignature: inspection.securitySignature,
          inspectionSignature: inspection.inspectionSignature,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
