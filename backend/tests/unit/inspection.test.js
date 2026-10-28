import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { validateAndProcessChecklist } from '../../src/utils/inspection.js';
import { AppError } from '../../src/utils/validation.js';

describe('Inspection Checklist and Result Business Logic', () => {
  const asset1Id = new mongoose.Types.ObjectId();
  const asset2Id = new mongoose.Types.ObjectId();
  const asset3Id = new mongoose.Types.ObjectId();

  const mockActiveRoomAssets = [
    { _id: asset1Id, name: 'ceiling fan', condition: 'WORKING', quantity: 1 },
    { _id: asset2Id, name: 'tube light', condition: 'GOOD', quantity: 2 },
    { _id: asset3Id, name: 'study cot', condition: 'GOOD', quantity: 1 },
  ];

  it('should calculate PASS when all checklist items are GOOD or WORKING', () => {
    const rawChecklist = [
      { assetId: asset1Id.toString(), observedCondition: 'WORKING', note: 'Running smooth' },
      { assetId: asset2Id.toString(), observedCondition: 'GOOD' },
      { assetId: asset3Id.toString(), observedCondition: 'GOOD', note: 'No scratches' },
    ];

    const result = validateAndProcessChecklist(rawChecklist, mockActiveRoomAssets);

    assert.equal(result.result, 'PASS');
    assert.equal(result.validatedChecklist.length, 3);
    assert.equal(result.flaggedAssets.length, 0);

    // Verify snapshot retains assetName
    assert.equal(result.validatedChecklist[0].assetName, 'ceiling fan');
    assert.equal(result.validatedChecklist[0].observedCondition, 'WORKING');
  });

  it('should calculate FAIL when any asset is DAMAGED', () => {
    const rawChecklist = [
      { assetId: asset1Id.toString(), observedCondition: 'WORKING' },
      { assetId: asset2Id.toString(), observedCondition: 'DAMAGED', note: 'Tube broken' },
      { assetId: asset3Id.toString(), observedCondition: 'GOOD' },
    ];

    const result = validateAndProcessChecklist(rawChecklist, mockActiveRoomAssets);

    assert.equal(result.result, 'FAIL');
    assert.equal(result.flaggedAssets.length, 1);
    assert.equal(result.flaggedAssets[0].assetName, 'tube light');
    assert.equal(result.flaggedAssets[0].observedCondition, 'DAMAGED');
    assert.equal(result.flaggedAssets[0].note, 'Tube broken');
  });

  it('should calculate FAIL when any asset is NOT_WORKING', () => {
    const rawChecklist = [
      { assetId: asset1Id.toString(), observedCondition: 'NOT_WORKING', note: 'Fan motor stuck' },
      { assetId: asset2Id.toString(), observedCondition: 'GOOD' },
      { assetId: asset3Id.toString(), observedCondition: 'GOOD' },
    ];

    const result = validateAndProcessChecklist(rawChecklist, mockActiveRoomAssets);

    assert.equal(result.result, 'FAIL');
    assert.equal(result.flaggedAssets.length, 1);
    assert.equal(result.flaggedAssets[0].assetName, 'ceiling fan');
    assert.equal(result.flaggedAssets[0].observedCondition, 'NOT_WORKING');
  });

  it('should reject checklist missing any active room asset with 400', () => {
    // Only 2 of the 3 active assets provided
    const incompleteChecklist = [
      { assetId: asset1Id.toString(), observedCondition: 'WORKING' },
      { assetId: asset2Id.toString(), observedCondition: 'GOOD' },
    ];

    assert.throws(
      () => validateAndProcessChecklist(incompleteChecklist, mockActiveRoomAssets),
      (err) => {
        assert(err instanceof AppError);
        assert.equal(err.statusCode, 400);
        assert(err.message.includes('Incomplete checkout inspection'));
        assert(err.message.includes('study cot'));
        return true;
      }
    );
  });

  it('should reject duplicate asset IDs in checklist with 400', () => {
    const duplicateChecklist = [
      { assetId: asset1Id.toString(), observedCondition: 'WORKING' },
      { assetId: asset1Id.toString(), observedCondition: 'WORKING' },
      { assetId: asset2Id.toString(), observedCondition: 'GOOD' },
    ];

    assert.throws(
      () => validateAndProcessChecklist(duplicateChecklist, mockActiveRoomAssets),
      (err) => {
        assert(err instanceof AppError);
        assert.equal(err.statusCode, 400);
        assert(err.message.includes('Duplicate asset ID'));
        return true;
      }
    );
  });

  it('should reject asset IDs that do not belong to the room with 400', () => {
    const foreignAssetId = new mongoose.Types.ObjectId();
    const foreignChecklist = [
      { assetId: asset1Id.toString(), observedCondition: 'WORKING' },
      { assetId: asset2Id.toString(), observedCondition: 'GOOD' },
      { assetId: foreignAssetId.toString(), observedCondition: 'GOOD' },
    ];

    assert.throws(
      () => validateAndProcessChecklist(foreignChecklist, mockActiveRoomAssets),
      (err) => {
        assert(err instanceof AppError);
        assert.equal(err.statusCode, 400);
        assert(err.message.includes('does not exist or is not an active asset in this room'));
        return true;
      }
    );
  });

  it('should reject invalid condition value with 400', () => {
    const invalidConditionChecklist = [
      { assetId: asset1Id.toString(), observedCondition: 'WORKING' },
      { assetId: asset2Id.toString(), observedCondition: 'INVALID_STATE' },
      { assetId: asset3Id.toString(), observedCondition: 'GOOD' },
    ];

    assert.throws(
      () => validateAndProcessChecklist(invalidConditionChecklist, mockActiveRoomAssets),
      (err) => {
        assert(err instanceof AppError);
        assert.equal(err.statusCode, 400);
        assert(err.message.includes('Invalid observed condition'));
        return true;
      }
    );
  });
});
