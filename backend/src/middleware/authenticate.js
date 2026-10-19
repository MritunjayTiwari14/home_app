import { verifyToken } from '../config/firebase.js';
import User from '../models/User.js';
import { AppError } from '../utils/validation.js';

/**
 * Authentication middleware that verifies Firebase ID tokens
 * and loads the corresponding registered and active MongoDB user profile.
 */
export async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentication required. Missing or malformed Authorization header.',
        },
      });
    }

    const token = authHeader.split('Bearer ')[1].trim();

    if (!token) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Bearer token cannot be empty.',
        },
      });
    }

    let decodedToken;
    try {
      decodedToken = await verifyToken(token);
    } catch (verifyError) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_TOKEN',
          message: 'Invalid or expired authentication token.',
        },
      });
    }

    const { uid } = decodedToken;

    if (!uid) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Token does not contain a valid user ID.',
        },
      });
    }

    // Look up application profile in MongoDB
    const userProfile = await User.findOne({ firebaseUid: uid });

    if (!userProfile) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'PROFILE_NOT_FOUND',
          message: 'User account is not registered in the HoME Management System. Contact a hostel administrator.',
        },
      });
    }

    if (!userProfile.isActive) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'USER_INACTIVE',
          message: 'Your user account has been deactivated. Contact a hostel administrator.',
        },
      });
    }

    // Attach verified user profile to request
    req.user = userProfile;
    req.firebaseUser = decodedToken;

    next();
  } catch (err) {
    next(err);
  }
}
