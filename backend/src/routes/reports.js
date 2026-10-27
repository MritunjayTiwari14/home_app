import express from 'express';
import mongoose from 'mongoose';
import Hostel from '../models/Hostel.js';
import Room from '../models/Room.js';
import Asset from '../models/Asset.js';
import MaintenanceRequest, { MAINTENANCE_STATUSES } from '../models/MaintenanceRequest.js';
import { authenticate } from '../middleware/authenticate.js';
import { requireRole } from '../middleware/authorize.js';
import {
  assertValidObjectId,
  validateEnum,
  parsePagination,
  AppError,
} from '../utils/validation.js';

const router = express.Router();

// Only HOSTEL_ADMIN users can access reports
router.use(authenticate, requireRole('HOSTEL_ADMIN'));

/**
 * GET /api/reports/rooms/:roomId/assets
 * Room-wise asset status report
 */
router.get('/rooms/:roomId/assets', async (req, res, next) => {
  try {
    const { roomId } = req.params;
    assertValidObjectId(roomId, 'Room ID');

    const room = await Room.findById(roomId).populate('hostelId', 'name hostelId isActive');
    if (!room) {
      throw new AppError('Room not found.', 404);
    }

    const assets = await Asset.find({ roomId: room._id }).sort({ name: 1 });

    const totalAssetRecords = assets.length;
    const totalPhysicalQuantity = assets.reduce((sum, a) => sum + (a.quantity || 0), 0);

    const conditionBreakdown = {
      GOOD: 0,
      WORKING: 0,
      NOT_WORKING: 0,
      DAMAGED: 0,
      UNKNOWN: 0,
    };

    assets.forEach((a) => {
      if (conditionBreakdown[a.condition] !== undefined) {
        conditionBreakdown[a.condition] += a.quantity || 0;
      }
    });

    res.json({
      success: true,
      data: {
        room: {
          _id: room._id,
          roomNumber: room.roomNumber,
          hostel: room.hostelId,
          assignedStudentIds: room.assignedStudentIds,
          isActive: room.isActive,
        },
        summary: {
          totalAssetRecords,
          totalPhysicalQuantity,
          conditionBreakdown,
        },
        assets,
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/reports/hostels/:hostelId/inventory
 * Hostel-wise inventory summary aggregation
 */
router.get('/hostels/:hostelId/inventory', async (req, res, next) => {
  try {
    const { hostelId } = req.params;
    assertValidObjectId(hostelId, 'Hostel ID');

    const hostel = await Hostel.findById(hostelId);
    if (!hostel) {
      throw new AppError('Hostel not found.', 404);
    }

    const hostelObjectId = new mongoose.Types.ObjectId(hostelId);

    // Total rooms in hostel
    const totalRooms = await Room.countDocuments({ hostelId: hostelObjectId });
    const activeRooms = await Room.countDocuments({ hostelId: hostelObjectId, isActive: true });

    // Inventory aggregation
    const inventoryStats = await Asset.aggregate([
      { $match: { hostelId: hostelObjectId, isActive: true } },
      {
        $group: {
          _id: '$condition',
          recordCount: { $sum: 1 },
          physicalQuantity: { $sum: '$quantity' },
        },
      },
    ]);

    let totalAssetRecords = 0;
    let totalPhysicalAssetQuantity = 0;
    const conditionCounts = {
      GOOD: { records: 0, physicalQuantity: 0 },
      WORKING: { records: 0, physicalQuantity: 0 },
      NOT_WORKING: { records: 0, physicalQuantity: 0 },
      DAMAGED: { records: 0, physicalQuantity: 0 },
      UNKNOWN: { records: 0, physicalQuantity: 0 },
    };

    inventoryStats.forEach((stat) => {
      totalAssetRecords += stat.recordCount;
      totalPhysicalAssetQuantity += stat.physicalQuantity;

      if (conditionCounts[stat._id]) {
        conditionCounts[stat._id] = {
          records: stat.recordCount,
          physicalQuantity: stat.physicalQuantity,
        };
      }
    });

    res.json({
      success: true,
      data: {
        hostel: {
          _id: hostel._id,
          name: hostel.name,
          hostelId: hostel.hostelId,
          isActive: hostel.isActive,
        },
        inventorySummary: {
          totalRooms,
          activeRooms,
          totalAssetRecords,
          totalPhysicalAssetQuantity,
          conditionCounts,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/reports/maintenance
 * Damage and maintenance report with optional hostel and status filters
 */
router.get('/maintenance', async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const filter = {};

    if (req.query.hostelId) {
      assertValidObjectId(req.query.hostelId, 'Hostel ID');
      filter.hostelId = req.query.hostelId;
    }

    if (req.query.status) {
      filter.status = validateEnum(req.query.status, MAINTENANCE_STATUSES, 'status');
    }

    // Status breakdown aggregation for high-level insight
    const statusAggregationFilter = { ...filter };
    if (filter.hostelId) {
      statusAggregationFilter.hostelId = new mongoose.Types.ObjectId(filter.hostelId);
    }

    const [statusBreakdown, requests, total] = await Promise.all([
      MaintenanceRequest.aggregate([
        { $match: statusAggregationFilter },
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
          },
        },
      ]),
      MaintenanceRequest.find(filter)
        .populate('hostelId', 'name hostelId')
        .populate('roomId', 'roomNumber')
        .populate('assetId', 'name quantity condition')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      MaintenanceRequest.countDocuments(filter),
    ]);

    const summaryByStatus = {
      PENDING: 0,
      APPROVED: 0,
      REJECTED: 0,
      COMPLETED: 0,
    };

    statusBreakdown.forEach((item) => {
      if (summaryByStatus[item._id] !== undefined) {
        summaryByStatus[item._id] = item.count;
      }
    });

    res.json({
      success: true,
      data: {
        summary: {
          totalRequests: total,
          byStatus: summaryByStatus,
        },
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

export default router;
