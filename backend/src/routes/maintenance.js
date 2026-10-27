import express from 'express';
import MaintenanceRequest, {
  MAINTENANCE_STATUSES,
  VALID_STATUS_TRANSITIONS,
} from '../models/MaintenanceRequest.js';
import Room from '../models/Room.js';
import Asset from '../models/Asset.js';
import { authenticate } from '../middleware/authenticate.js';
import { requireRole, userHasHostelAccess } from '../middleware/authorize.js';
import {
  assertValidObjectId,
  validateEnum,
  parsePagination,
  AppError,
} from '../utils/validation.js';

const router = express.Router();

router.use(authenticate);

/**
 * POST /api/maintenance-requests
 * Report an asset damage/problem manually
 * (HOSTEL_ADMIN, WARDEN, SECURITY)
 */
router.post(
  '/',
  requireRole('HOSTEL_ADMIN', 'WARDEN', 'SECURITY'),
  async (req, res, next) => {
    try {
      const { hostelId, roomId, assetId, description } = req.body;

      if (!hostelId) throw new AppError('Hostel ID is required.', 400);
      if (!roomId) throw new AppError('Room ID is required.', 400);
      if (!assetId) throw new AppError('Asset ID is required.', 400);
      if (!description || typeof description !== 'string' || !description.trim()) {
        throw new AppError('Description is required.', 400);
      }

      assertValidObjectId(hostelId, 'Hostel ID');
      assertValidObjectId(roomId, 'Room ID');
      assertValidObjectId(assetId, 'Asset ID');

      // Check room and hostel relationship
      const room = await Room.findById(roomId);
      if (!room) {
        throw new AppError('Room not found.', 404);
      }
      if (room.hostelId.toString() !== hostelId.toString()) {
        throw new AppError('Room does not belong to the specified hostel.', 400);
      }

      // Check asset and room relationship
      const asset = await Asset.findById(assetId);
      if (!asset) {
        throw new AppError('Asset not found.', 404);
      }
      if (asset.roomId.toString() !== roomId.toString()) {
        throw new AppError('Asset does not belong to the specified room.', 400);
      }

      // Check user permission for the hostel
      if (!userHasHostelAccess(req.user, room.hostelId)) {
        throw new AppError('Access denied. You do not have permission for this hostel.', 403);
      }

      const newRequest = await MaintenanceRequest.create({
        hostelId: room.hostelId,
        roomId: room._id,
        assetId: asset._id,
        description: description.trim(),
        status: 'PENDING',
        reportedByUid: req.user.firebaseUid,
      });

      res.status(201).json({
        success: true,
        data: {
          maintenanceRequest: newRequest,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/maintenance-requests
 * List maintenance requests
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

    if (req.query.assetId) {
      assertValidObjectId(req.query.assetId, 'Asset ID');
      filter.assetId = req.query.assetId;
    }

    if (req.query.status) {
      filter.status = validateEnum(req.query.status, MAINTENANCE_STATUSES, 'status');
    }

    const [requests, total] = await Promise.all([
      MaintenanceRequest.find(filter)
        .populate('hostelId', 'name hostelId')
        .populate('roomId', 'roomNumber')
        .populate('assetId', 'name quantity condition')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      MaintenanceRequest.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: {
        maintenanceRequests: requests,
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
 * GET /api/maintenance-requests/:requestId
 * Retrieve a single maintenance request
 */
router.get('/:requestId', async (req, res, next) => {
  try {
    const { requestId } = req.params;
    assertValidObjectId(requestId, 'Request ID');

    const request = await MaintenanceRequest.findById(requestId)
      .populate('hostelId', 'name hostelId')
      .populate('roomId', 'roomNumber')
      .populate('assetId', 'name quantity condition')
      .populate('inspectionId');

    if (!request) {
      throw new AppError('Maintenance request not found.', 404);
    }

    const hostelId = request.hostelId?._id || request.hostelId;
    if (!userHasHostelAccess(req.user, hostelId)) {
      throw new AppError('Access denied. You do not have permission for this hostel.', 403);
    }

    res.json({
      success: true,
      data: {
        maintenanceRequest: request,
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /api/maintenance-requests/:requestId
 * Update status of maintenance request (Admin only)
 */
router.patch('/:requestId', requireRole('HOSTEL_ADMIN'), async (req, res, next) => {
  try {
    const { requestId } = req.params;
    assertValidObjectId(requestId, 'Request ID');

    const request = await MaintenanceRequest.findById(requestId);
    if (!request) {
      throw new AppError('Maintenance request not found.', 404);
    }

    const { status, description } = req.body;

    if (status !== undefined) {
      const newStatus = validateEnum(status, MAINTENANCE_STATUSES, 'status');

      // Validate status transition
      const allowedNextStatuses = VALID_STATUS_TRANSITIONS[request.status] || [];
      if (!allowedNextStatuses.includes(newStatus)) {
        throw new AppError(
          `Invalid status transition from '${request.status}' to '${newStatus}'. Allowed transitions: [${allowedNextStatuses.join(', ')}]`,
          400
        );
      }

      request.status = newStatus;
    }

    if (description !== undefined) {
      if (!description || typeof description !== 'string' || !description.trim()) {
        throw new AppError('Description cannot be empty.', 400);
      }
      request.description = description.trim();
    }

    await request.save();

    res.json({
      success: true,
      data: {
        maintenanceRequest: request,
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
