import express from 'express';
import User, { USER_ROLES } from '../models/User.js';
import Hostel from '../models/Hostel.js';
import { authenticate } from '../middleware/authenticate.js';
import { requireRole } from '../middleware/authorize.js';
import { getFirebaseUser } from '../config/firebase.js';
import {
  assertValidObjectId,
  validateEnum,
  parsePagination,
  AppError,
  isValidObjectId,
} from '../utils/validation.js';

const router = express.Router();

// Apply authentication to all user routes
router.use(authenticate);

/**
 * GET /api/users/me
 * Retrieve the currently authenticated user's profile and assigned hostels.
 * Accessible by any active authenticated role (HOSTEL_ADMIN, WARDEN, SECURITY).
 */
router.get('/me', async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).populate('assignedHostelIds', 'name hostelId isActive');
    res.json({
      success: true,
      data: {
        user: user || req.user,
      },
    });
  } catch (err) {
    next(err);
  }
});

// Administrative user management routes are restricted to HOSTEL_ADMIN
router.use(requireRole('HOSTEL_ADMIN'));

/**
 * GET /api/users
 * List authorized application users
 */
router.get('/', async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const filter = {};

    if (req.query.role) {
      filter.role = validateEnum(req.query.role, USER_ROLES, 'role');
    }

    if (req.query.isActive !== undefined) {
      filter.isActive = req.query.isActive === 'true';
    }

    const [users, total] = await Promise.all([
      User.find(filter)
        .populate('assignedHostelIds', 'name hostelId isActive')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      User.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: {
        users,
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
 * POST /api/users
 * Register an existing Firebase UID in MongoDB
 */
router.post('/', async (req, res, next) => {
  try {
    const { firebaseUid, displayName, email, phoneNumber, role, assignedHostelIds } = req.body;

    if (!firebaseUid || typeof firebaseUid !== 'string' || !firebaseUid.trim()) {
      throw new AppError('Firebase UID is required.', 400);
    }
    const cleanUid = firebaseUid.trim();

    if (!role) {
      throw new AppError('Role is required.', 400);
    }
    const validatedRole = validateEnum(role, USER_ROLES, 'role');

    // 1. Verify UID exists in Firebase Authentication
    let firebaseRecord;
    try {
      firebaseRecord = await getFirebaseUser(cleanUid);
    } catch (firebaseErr) {
      throw new AppError(
        `Firebase account verification failed: User with UID '${cleanUid}' does not exist in Firebase Authentication.`,
        400
      );
    }

    // 2. Check if already registered in MongoDB
    const existingUser = await User.findOne({ firebaseUid: cleanUid });
    if (existingUser) {
      throw new AppError(
        `User with Firebase UID '${cleanUid}' is already registered in the application profile registry.`,
        409
      );
    }

    // 3. Validate assignedHostelIds if provided
    let validHostelIds = [];
    if (assignedHostelIds !== undefined) {
      if (!Array.isArray(assignedHostelIds)) {
        throw new AppError('assignedHostelIds must be an array of hostel IDs.', 400);
      }
      for (const hId of assignedHostelIds) {
        assertValidObjectId(hId, 'Assigned Hostel ID');
      }
      // Check that hostels exist
      if (assignedHostelIds.length > 0) {
        const count = await Hostel.countDocuments({ _id: { $in: assignedHostelIds } });
        if (count !== assignedHostelIds.length) {
          throw new AppError('One or more specified hostel IDs do not exist in the database.', 400);
        }
      }
      validHostelIds = assignedHostelIds;
    }

    // 4. Create user profile in MongoDB
    const newUser = await User.create({
      firebaseUid: cleanUid,
      displayName: displayName?.trim() || firebaseRecord.displayName || '',
      email: email?.trim().toLowerCase() || firebaseRecord.email || '',
      phoneNumber: phoneNumber?.trim() || firebaseRecord.phoneNumber || '',
      role: validatedRole,
      assignedHostelIds: validHostelIds,
      isActive: true,
    });

    res.status(201).json({
      success: true,
      data: {
        user: newUser,
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /api/users/:uid
 * Update a user's role, access, or hostel assignment
 */
router.patch('/:uid', async (req, res, next) => {
  try {
    const { uid } = req.params;

    // Search by firebaseUid or MongoDB _id
    const query = isValidObjectId(uid)
      ? { $or: [{ firebaseUid: uid }, { _id: uid }] }
      : { firebaseUid: uid };

    const user = await User.findOne(query);
    if (!user) {
      throw new AppError(`User '${uid}' not found in registry.`, 404);
    }

    const { role, assignedHostelIds, isActive, displayName, phoneNumber, email } = req.body;

    if (role !== undefined) {
      user.role = validateEnum(role, USER_ROLES, 'role');
    }

    if (assignedHostelIds !== undefined) {
      if (!Array.isArray(assignedHostelIds)) {
        throw new AppError('assignedHostelIds must be an array of hostel IDs.', 400);
      }
      for (const hId of assignedHostelIds) {
        assertValidObjectId(hId, 'Assigned Hostel ID');
      }
      if (assignedHostelIds.length > 0) {
        const count = await Hostel.countDocuments({ _id: { $in: assignedHostelIds } });
        if (count !== assignedHostelIds.length) {
          throw new AppError('One or more specified hostel IDs do not exist in the database.', 400);
        }
      }
      user.assignedHostelIds = assignedHostelIds;
    }

    if (isActive !== undefined) {
      user.isActive = Boolean(isActive);
    }

    if (displayName !== undefined) {
      user.displayName = String(displayName).trim();
    }

    if (phoneNumber !== undefined) {
      user.phoneNumber = String(phoneNumber).trim();
    }

    if (email !== undefined) {
      user.email = String(email).trim().toLowerCase();
    }

    await user.save();

    res.json({
      success: true,
      data: {
        user,
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
