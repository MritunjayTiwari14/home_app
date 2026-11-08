import mongoose from 'mongoose';
import { VALID_ASSET_CONDITIONS } from '../utils/inspection.js';

const checklistItemSchema = new mongoose.Schema(
  {
    assetId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Asset',
      required: true,
    },
    assetName: {
      type: String,
      required: true,
      trim: true,
    },
    observedCondition: {
      type: String,
      required: true,
      enum: VALID_ASSET_CONDITIONS,
    },
    note: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { _id: false }
);

const photoMetadataSchema = new mongoose.Schema(
  {
    photoId: {
      // NOTE: intentionally NOT `unique: true`. A unique index on an array
      // sub-field ("photos.photoId") indexes inspections with an empty
      // `photos` array as null, so the 2nd inspection without photos failed
      // with E11000 "photos.photoId 'null' already exists". photoId is a
      // server-generated UUID, so collisions are not a practical concern.
      type: String,
      required: true,
    },
    inspectionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Inspection',
    },
    publicId: {
      type: String,
      required: true,
      trim: true,
    },
    format: {
      type: String,
      trim: true,
    },
    mimeType: {
      type: String,
      trim: true,
    },
    size: {
      type: Number,
    },
    uploadedByUid: {
      type: String,
      required: true,
      trim: true,
    },
    uploadedAt: {
      type: Date,
      default: Date.now,
    },
    secureUrl: {
      type: String,
      trim: true,
    },
  },
  { _id: true }
);

const inspectionSchema = new mongoose.Schema(
  {
    hostelId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Hostel',
      required: [true, 'Hostel ID is required'],
      index: true,
    },
    roomId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Room',
      required: [true, 'Room ID is required'],
      index: true,
    },
    inspectionType: {
      type: String,
      enum: ['CHECK_OUT'],
      default: 'CHECK_OUT',
      required: true,
    },
    performedByUid: {
      type: String,
      required: [true, 'Staff Firebase UID is required'],
      index: true,
    },
    checklist: {
      type: [checklistItemSchema],
      required: true,
      validate: {
        validator: (v) => Array.isArray(v) && v.length > 0,
        message: 'Inspection must contain at least one checklist item',
      },
    },
    result: {
      type: String,
      enum: ['PASS', 'FAIL'],
      required: [true, 'Inspection result (PASS/FAIL) is required'],
      index: true,
    },
    photos: {
      type: [photoMetadataSchema],
      default: [],
    },
    studentSignature: {
      type: String,
      trim: true,
      default: null,
    },
    securitySignature: {
      type: String,
      trim: true,
      default: null,
    },
    inspectionSignature: {
      type: String,
      trim: true,
      default: null,
    },
    inspectedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  {
    timestamps: true,
    collection: 'inspections',
  }
);

inspectionSchema.index({ hostelId: 1, roomId: 1, inspectedAt: -1 });
// Non-unique lookup index for GET /inspections/:id/photos/:photoId
inspectionSchema.index({ 'photos.photoId': 1 });

const Inspection = mongoose.model('Inspection', inspectionSchema);

/**
 * Drop the legacy unique index on photos.photoId if a previous schema version
 * created it. Mongoose never drops indexes on its own, so without this the old
 * unique index would keep rejecting inspections even after the schema fix.
 */
export async function dropLegacyPhotoIdIndex() {
  try {
    const indexes = await Inspection.collection.indexes();
    const legacy = indexes.find(
      (idx) => idx.key && idx.key['photos.photoId'] === 1 && idx.unique
    );
    if (legacy) {
      await Inspection.collection.dropIndex(legacy.name);
      console.log(`[MongoDB] Dropped legacy unique index '${legacy.name}' on inspections.`);
      await Inspection.createIndexes();
    }
  } catch (err) {
    // Collection may not exist yet (fresh DB) - nothing to drop.
    if (err.codeName !== 'NamespaceNotFound') {
      console.warn('[MongoDB] Could not verify legacy photoId index:', err.message);
    }
  }
}
export default Inspection;
