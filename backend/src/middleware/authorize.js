import { AppError } from '../utils/validation.js';

/**
 * Middleware to restrict access to specific user roles
 * @param {...string} allowedRoles Allowed roles (e.g. 'HOSTEL_ADMIN', 'WARDEN', 'SECURITY')
 */
export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentication required before role authorization.',
        },
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: `Access denied. Requires one of the following roles: [${allowedRoles.join(', ')}]. Your role is '${req.user.role}'.`,
        },
      });
    }

    next();
  };
}

/**
 * Check whether a user has permission to access a specific hostel.
 * HOSTEL_ADMIN has access to all hostels.
 * WARDEN and SECURITY only have access to hostels listed in assignedHostelIds.
 * 
 * @param {object} user req.user
 * @param {string|object} hostelId Target hostel MongoDB ObjectId or string
 * @returns {boolean}
 */
export function userHasHostelAccess(user, hostelId) {
  if (!user) return false;
  if (user.role === 'HOSTEL_ADMIN') return true;

  if (!hostelId) return false;
  const targetIdStr = hostelId.toString();

  return (
    Array.isArray(user.assignedHostelIds) &&
    user.assignedHostelIds.some((id) => id.toString() === targetIdStr)
  );
}

/**
 * Middleware that validates hostel access.
 * If user is HOSTEL_ADMIN, passes immediately.
 * Otherwise, resolves the hostelId using the resolver function and verifies membership.
 * 
 * @param {Function} getHostelId Function(req) that returns a hostelId or Promise<hostelId>
 */
export function requireHostelAccess(getHostelId) {
  return async (req, res, next) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'Authentication required.',
          },
        });
      }

      if (req.user.role === 'HOSTEL_ADMIN') {
        return next();
      }

      const hostelId = await getHostelId(req);
      if (!hostelId) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'BAD_REQUEST',
            message: 'Unable to determine target hostel for permission check.',
          },
        });
      }

      if (!userHasHostelAccess(req.user, hostelId)) {
        return res.status(403).json({
          success: false,
          error: {
            code: 'FORBIDDEN',
            message: 'Access denied. You are not assigned to manage this hostel.',
          },
        });
      }

      next();
    } catch (err) {
      next(err);
    }
  };
}
