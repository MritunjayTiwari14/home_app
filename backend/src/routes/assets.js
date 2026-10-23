import express from 'express';
import Asset from '../models/Asset.js';
import { authenticate } from '../middleware/authenticate.js';
import { requireRole, userHasHostelAccess } from '../middleware/authorize.js';
import {
  assertValidObjectId,
  validatePositiveInteger,
  validateEnum,
  AppError,
} from '../utils/validation.js';
import { VALID_ASSET_CONDITIONS } from '../utils/inspection.js';

const router = express.Router();

router.use(authenticate);

/**
 * GET /api/assets/:assetId
 * Retrieve asset details
 */
router.get('/:assetId', async (req, res, next) => {
  try {
    const { assetId } = req.params;
    assertValidObjectId(assetId, 'Asset ID');

    const asset = await Asset.findById(assetId)
      .populate('hostelId', 'name hostelId')
      .populate('roomId', 'roomNumber');

    if (!asset) {
      throw new AppError('Asset not found.', 404);
    }

    const hostelId = asset.hostelId?._id || asset.hostelId;
    if (!userHasHostelAccess(req.user, hostelId)) {
      throw new AppError('Access denied. You do not have permission for this hostel.', 403);
    }

    res.json({
      success: true,
      data: {
        asset,
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /api/assets/:assetId
 * Update an asset's details, quantity, condition, or active status (Admin only)
 */
router.patch('/:assetId', requireRole('HOSTEL_ADMIN'), async (req, res, next) => {
  try {
    const { assetId } = req.params;
    assertValidObjectId(assetId, 'Asset ID');

    const asset = await Asset.findById(assetId);
    if (!asset) {
      throw new AppError('Asset not found.', 404);
    }

    const { name, quantity, condition, isActive } = req.body;

    if (name !== undefined) {
      if (!name || typeof name !== 'string' || !name.trim()) {
        throw new AppError('Asset name cannot be empty.', 400);
      }
      asset.name = name.trim().toLowerCase();
    }

    if (quantity !== undefined) {
      asset.quantity = validatePositiveInteger(quantity, 'Asset quantity');
    }

    if (condition !== undefined) {
      asset.condition = validateEnum(condition, VALID_ASSET_CONDITIONS, 'Asset condition');
    }

    if (isActive !== undefined) {
      asset.isActive = Boolean(isActive);
    }

    await asset.save();

    res.json({
      success: true,
      data: {
        asset,
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
