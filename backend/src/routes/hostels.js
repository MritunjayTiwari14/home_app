import express from 'express';
import Hostel from '../models/Hostel.js';
import Room from '../models/Room.js';
import { authenticate } from '../middleware/authenticate.js';
import { requireRole, userHasHostelAccess } from '../middleware/authorize.js';
import {
  assertValidObjectId,
  parsePagination,
  AppError,
} from '../utils/validation.js';

const router = express.Router();

// Apply authentication to all hostel endpoints
router.use(authenticate);

/**
 * GET /api/hostels
 * List hostels (Admin: all hostels; Staff: assigned hostels)
 */
router.get('/', async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const filter = {};

    if (req.user.role !== 'HOSTEL_ADMIN') {
      filter._id = { $in: req.user.assignedHostelIds || [] };
    }

    if (req.query.isActive !== undefined) {
      filter.isActive = req.query.isActive === 'true';
    }

    const [hostels, total] = await Promise.all([
      Hostel.find(filter).sort({ name: 1 }).skip(skip).limit(limit),
      Hostel.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: {
        hostels,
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
 * POST /api/hostels
 * Create a new hostel (Admin only)
 */
router.post('/', requireRole('HOSTEL_ADMIN'), async (req, res, next) => {
  try {
    const { name, hostelId, isActive } = req.body;

    if (!name || typeof name !== 'string' || !name.trim()) {
      throw new AppError('Hostel name is required.', 400);
    }

    const newHostel = await Hostel.create({
      name: name.trim(),
      hostelId: hostelId ? hostelId.trim() : undefined,
      isActive: isActive !== undefined ? Boolean(isActive) : true,
    });

    res.status(201).json({
      success: true,
      data: {
        hostel: newHostel,
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/hostels/:hostelId
 * Retrieve hostel details
 */
router.get('/:hostelId', async (req, res, next) => {
  try {
    const { hostelId } = req.params;
    assertValidObjectId(hostelId, 'Hostel ID');

    if (!userHasHostelAccess(req.user, hostelId)) {
      throw new AppError('Access denied. You do not have permission for this hostel.', 403);
    }

    const hostel = await Hostel.findById(hostelId);
    if (!hostel) {
      throw new AppError('Hostel not found.', 404);
    }

    res.json({
      success: true,
      data: {
        hostel,
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /api/hostels/:hostelId
 * Update hostel details (Admin only - supports soft deactivation)
 */
router.patch('/:hostelId', requireRole('HOSTEL_ADMIN'), async (req, res, next) => {
  try {
    const { hostelId } = req.params;
    assertValidObjectId(hostelId, 'Hostel ID');

    const hostel = await Hostel.findById(hostelId);
    if (!hostel) {
      throw new AppError('Hostel not found.', 404);
    }

    const { name, hostelId: customHostelId, isActive } = req.body;

    if (name !== undefined) {
      if (!name || typeof name !== 'string' || !name.trim()) {
        throw new AppError('Hostel name cannot be empty.', 400);
      }
      hostel.name = name.trim();
    }

    if (customHostelId !== undefined) {
      hostel.hostelId = customHostelId ? customHostelId.trim() : undefined;
    }

    if (isActive !== undefined) {
      hostel.isActive = Boolean(isActive);
    }

    await hostel.save();

    res.json({
      success: true,
      data: {
        hostel,
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/hostels/:hostelId/rooms
 * List rooms in a hostel
 */
router.get('/:hostelId/rooms', async (req, res, next) => {
  try {
    const { hostelId } = req.params;
    assertValidObjectId(hostelId, 'Hostel ID');

    if (!userHasHostelAccess(req.user, hostelId)) {
      throw new AppError('Access denied. You do not have permission for this hostel.', 403);
    }

    const hostel = await Hostel.findById(hostelId);
    if (!hostel) {
      throw new AppError('Hostel not found.', 404);
    }

    const { page, limit, skip } = parsePagination(req.query);
    const filter = { hostelId };

    if (req.query.isActive !== undefined) {
      filter.isActive = req.query.isActive === 'true';
    }

    const [rooms, total] = await Promise.all([
      Room.find(filter).sort({ roomNumber: 1 }).skip(skip).limit(limit),
      Room.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: {
        rooms,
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
 * POST /api/hostels/:hostelId/rooms
 * Add a room to a hostel (Admin only)
 */
router.post('/:hostelId/rooms', requireRole('HOSTEL_ADMIN'), async (req, res, next) => {
  try {
    const { hostelId } = req.params;
    assertValidObjectId(hostelId, 'Hostel ID');

    const hostel = await Hostel.findById(hostelId);
    if (!hostel) {
      throw new AppError('Hostel not found. Cannot add room to nonexistent hostel.', 404);
    }

    const { roomNumber, assignedStudentIds, isActive } = req.body;

    if (!roomNumber || typeof roomNumber !== 'string' || !roomNumber.trim()) {
      throw new AppError('Room number is required.', 400);
    }

    const trimmedRoomNumber = roomNumber.trim();

    // Check for existing room in the same hostel
    const existingRoom = await Room.findOne({ hostelId, roomNumber: trimmedRoomNumber });
    if (existingRoom) {
      throw new AppError(
        `Room '${trimmedRoomNumber}' already exists in hostel '${hostel.name}'.`,
        409
      );
    }

    let studentIds = [];
    if (assignedStudentIds !== undefined) {
      if (!Array.isArray(assignedStudentIds)) {
        throw new AppError('assignedStudentIds must be an array of strings.', 400);
      }
      studentIds = assignedStudentIds.map((id) => String(id).trim()).filter(Boolean);
    }

    const newRoom = await Room.create({
      hostelId,
      roomNumber: trimmedRoomNumber,
      assignedStudentIds: studentIds,
      isActive: isActive !== undefined ? Boolean(isActive) : true,
    });

    res.status(201).json({
      success: true,
      data: {
        room: newRoom,
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
