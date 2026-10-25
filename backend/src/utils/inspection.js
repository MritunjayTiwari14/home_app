import { AppError, isValidObjectId } from './validation.js';

export const VALID_ASSET_CONDITIONS = ['UNKNOWN', 'WORKING', 'NOT_WORKING', 'GOOD', 'DAMAGED'];

/**
 * Validate a checkout inspection checklist against the active room assets.
 * 
 * Rules:
 * 1. Checklist must be a non-empty array.
 * 2. Every active asset in the room must appear exactly once.
 * 3. No duplicate asset IDs allowed.
 * 4. No asset IDs from outside the room allowed.
 * 5. Observed condition must be valid.
 * 
 * @param {Array<object>} rawChecklist Checklist submitted by client
 * @param {Array<object>} activeRoomAssets Active assets fetched from DB for the room
 * @returns {{
 *   validatedChecklist: Array<object>,
 *   result: 'PASS' | 'FAIL',
 *   flaggedAssets: Array<object>
 * }}
 */
export function validateAndProcessChecklist(rawChecklist, activeRoomAssets) {
  if (!Array.isArray(rawChecklist)) {
    throw new AppError('Checklist must be an array of asset inspections.', 400);
  }

  // Create a map of active assets by ID for O(1) lookup
  const roomAssetMap = new Map();
  for (const asset of activeRoomAssets) {
    roomAssetMap.set(asset._id.toString(), asset);
  }

  if (roomAssetMap.size === 0) {
    throw new AppError('The room has no active assets configured in inventory. Configure assets before conducting checkout inspection.', 400);
  }

  const seenAssetIds = new Set();
  const validatedChecklist = [];
  const flaggedAssets = [];
  let hasFailureCondition = false;

  for (const item of rawChecklist) {
    if (!item || typeof item !== 'object') {
      throw new AppError('Malformed checklist entry found.', 400);
    }

    const { assetId, observedCondition, note } = item;

    if (!assetId || !isValidObjectId(assetId)) {
      throw new AppError(`Invalid or missing assetId in checklist: '${assetId}'`, 400);
    }

    const strAssetId = assetId.toString();

    // Check for duplicates
    if (seenAssetIds.has(strAssetId)) {
      throw new AppError(`Duplicate asset ID in checklist: ${strAssetId}. Each active asset must appear exactly once.`, 400);
    }
    seenAssetIds.add(strAssetId);

    // Verify asset belongs to room
    const dbAsset = roomAssetMap.get(strAssetId);
    if (!dbAsset) {
      throw new AppError(`Asset with ID ${strAssetId} does not exist or is not an active asset in this room.`, 400);
    }

    // Verify condition
    if (!observedCondition || !VALID_ASSET_CONDITIONS.includes(observedCondition)) {
      throw new AppError(
        `Invalid observed condition '${observedCondition}' for asset '${dbAsset.name}'. Allowed conditions: ${VALID_ASSET_CONDITIONS.join(', ')}`,
        400
      );
    }

    // Capture historical snapshot
    const checklistSnapshot = {
      assetId: dbAsset._id,
      assetName: dbAsset.name,
      observedCondition: observedCondition,
      note: typeof note === 'string' ? note.trim().slice(0, 500) : '',
    };

    validatedChecklist.push(checklistSnapshot);

    // Check failure condition
    if (observedCondition === 'DAMAGED' || observedCondition === 'NOT_WORKING') {
      hasFailureCondition = true;
      flaggedAssets.push({
        assetId: dbAsset._id,
        assetName: dbAsset.name,
        observedCondition: observedCondition,
        note: checklistSnapshot.note,
      });
    }
  }

  // Ensure every active asset in the room was inspected
  if (seenAssetIds.size !== roomAssetMap.size) {
    const missingAssetNames = [];
    for (const [id, asset] of roomAssetMap.entries()) {
      if (!seenAssetIds.has(id)) {
        missingAssetNames.push(`${asset.name} (${id})`);
      }
    }
    throw new AppError(
      `Incomplete checkout inspection. Missing active room assets: ${missingAssetNames.join(', ')}. All active assets must be inspected.`,
      400
    );
  }

  const result = hasFailureCondition ? 'FAIL' : 'PASS';

  return {
    validatedChecklist,
    result,
    flaggedAssets,
  };
}
