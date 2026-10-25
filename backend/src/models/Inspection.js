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
      type: String,
      required: true,
      unique: true,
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

const Inspection = mongoose.model('Inspection', inspectionSchema);
export default Inspection;
