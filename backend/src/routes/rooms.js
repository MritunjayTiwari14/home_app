import express from 'express';
import Room from '../models/Room.js';
import Hostel from '../models/Hostel.js';
import Asset from '../models/Asset.js';
import { authenticate } from '../middleware/authenticate.js';
import { requireRole, userHasHostelAccess } from '../middleware/authorize.js';
import {
  assertValidObjectId,
  validatePositiveInteger,
  validateEnum,
  parsePagination,
  AppError,
} from '../utils/validation.js';
import { VALID_ASSET_CONDITIONS } from '../utils/inspection.js';

const router = express.Router();

router.use(authenticate);

/**
 * GET /api/rooms/:roomId
 * Retrieve room details
 */
router.get('/:roomId', async (req, res, next) => {
  try {
    const { roomId } = req.params;
    assertValidObjectId(roomId, 'Room ID');

    const room = await Room.findById(roomId).populate('hostelId', 'name hostelId isActive');
    if (!room) {
      throw new AppError('Room not found.', 404);
    }

    const hostelId = room.hostelId?._id || room.hostelId;
    if (!userHasHostelAccess(req.user, hostelId)) {
      throw new AppError('Access denied. You do not have permission for this hostel.', 403);
    }

    res.json({
      success: true,
      data: {
        room,
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /api/rooms/:roomId
 * Update room details (Admin only - supports soft deactivation)
 */
router.patch('/:roomId', requireRole('HOSTEL_ADMIN'), async (req, res, next) => {
  try {
    const { roomId } = req.params;
    assertValidObjectId(roomId, 'Room ID');

    const room = await Room.findById(roomId);
    if (!room) {
      throw new AppError('Room not found.', 404);
    }

    const { roomNumber, assignedStudentIds, isActive } = req.body;

    if (roomNumber !== undefined) {
      if (!roomNumber || typeof roomNumber !== 'string' || !roomNumber.trim()) {
        throw new AppError('Room number cannot be empty.', 400);
      }
      const trimmedRoomNumber = roomNumber.trim();
      if (trimmedRoomNumber !== room.roomNumber) {
        const existing = await Room.findOne({
          hostelId: room.hostelId,
          roomNumber: trimmedRoomNumber,
          _id: { $ne: room._id },
        });
        if (existing) {
          throw new AppError(
            `Room number '${trimmedRoomNumber}' is already in use in this hostel.`,
            409
          );
        }
        room.roomNumber = trimmedRoomNumber;
      }
    }

    if (assignedStudentIds !== undefined) {
      if (!Array.isArray(assignedStudentIds)) {
        throw new AppError('assignedStudentIds must be an array of strings.', 400);
      }
      room.assignedStudentIds = assignedStudentIds
        .map((id) => String(id).trim())
        .filter(Boolean);
    }

    if (isActive !== undefined) {
      room.isActive = Boolean(isActive);
    }

    await room.save();

    res.json({
      success: true,
      data: {
        room,
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/rooms/:roomId/assets
 * List assets belonging to a room
 */
router.get('/:roomId/assets', async (req, res, next) => {
  try {
    const { roomId } = req.params;
    assertValidObjectId(roomId, 'Room ID');

    const room = await Room.findById(roomId);
    if (!room) {
      throw new AppError('Room not found.', 404);
    }

    if (!userHasHostelAccess(req.user, room.hostelId)) {
      throw new AppError('Access denied. You do not have permission for this hostel.', 403);
    }

    const { page, limit, skip } = parsePagination(req.query);
    const filter = { roomId };

    if (req.query.isActive !== undefined) {
      filter.isActive = req.query.isActive === 'true';
    }

    const [assets, total] = await Promise.all([
      Asset.find(filter).sort({ name: 1 }).skip(skip).limit(limit),
      Asset.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: {
        assets,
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
 * POST /api/rooms/:roomId/assets
 * Add an asset to a room (Admin only)
 */
router.post('/:roomId/assets', requireRole('HOSTEL_ADMIN'), async (req, res, next) => {
  try {
    const { roomId } = req.params;
    assertValidObjectId(roomId, 'Room ID');

    const room = await Room.findById(roomId);
    if (!room) {
      throw new AppError('Room not found. Cannot add asset to nonexistent room.', 404);
    }

    const { name, quantity, condition, isActive } = req.body;

    if (!name || typeof name !== 'string' || !name.trim()) {
      throw new AppError('Asset name is required.', 400);
    }

    const normalizedName = name.trim().toLowerCase();
    const validatedQuantity = validatePositiveInteger(quantity, 'Asset quantity');

    let validatedCondition = 'WORKING';
    if (condition !== undefined) {
      validatedCondition = validateEnum(condition, VALID_ASSET_CONDITIONS, 'Asset condition');
    }

    // Check if an asset record for this asset name already exists in this room
    const existingAsset = await Asset.findOne({
      roomId: room._id,
      name: normalizedName,
      isActive: true,
    });

    if (existingAsset) {
      throw new AppError(
        `An active asset of type '${normalizedName}' already exists in this room. Update the existing asset quantity or details instead.`,
        409
      );
    }

    const newAsset = await Asset.create({
      hostelId: room.hostelId,
      roomId: room._id,
      name: normalizedName,
      quantity: validatedQuantity,
      condition: validatedCondition,
      isActive: isActive !== undefined ? Boolean(isActive) : true,
    });

    res.status(201).json({
      success: true,
      data: {
        asset: newAsset,
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
