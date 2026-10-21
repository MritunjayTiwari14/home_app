import mongoose from 'mongoose';
import { VALID_ASSET_CONDITIONS } from '../utils/inspection.js';

export const STANDARD_ASSET_NAMES = ['fan', 'light', 'cot', 'table', 'chair', 'cupboard'];

const assetSchema = new mongoose.Schema(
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
    name: {
      type: String,
      required: [true, 'Asset name is required'],
      trim: true,
      lowercase: true,
    },
    quantity: {
      type: Number,
      required: [true, 'Quantity is required'],
      min: [1, 'Quantity must be at least 1'],
      validate: {
        validator: Number.isInteger,
        message: '{VALUE} is not an integer value for quantity',
      },
    },
    condition: {
      type: String,
      enum: {
        values: VALID_ASSET_CONDITIONS,
        message: '{VALUE} is not a valid asset condition',
      },
      default: 'WORKING',
      index: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
    collection: 'assets',
  }
);

// Compound index to quickly find active assets in a room
assetSchema.index({ roomId: 1, isActive: 1 });
assetSchema.index({ hostelId: 1, isActive: 1 });

const Asset = mongoose.model('Asset', assetSchema);
export default Asset;
