import mongoose from 'mongoose';

export const MAINTENANCE_STATUSES = ['PENDING', 'APPROVED', 'REJECTED', 'COMPLETED'];

export const VALID_STATUS_TRANSITIONS = {
  PENDING: ['APPROVED', 'REJECTED'],
  APPROVED: ['COMPLETED', 'REJECTED'],
  REJECTED: [], // Terminal state
  COMPLETED: [], // Terminal state
};

const maintenanceRequestSchema = new mongoose.Schema(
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
    assetId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Asset',
      required: [true, 'Asset ID is required'],
      index: true,
    },
    inspectionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Inspection',
      default: null,
      index: true,
    },
    description: {
      type: String,
      required: [true, 'Issue description is required'],
      trim: true,
    },
    status: {
      type: String,
      enum: {
        values: MAINTENANCE_STATUSES,
        message: '{VALUE} is not a valid maintenance request status',
      },
      default: 'PENDING',
      index: true,
    },
    reportedByUid: {
      type: String,
      required: [true, 'Reporting staff Firebase UID is required'],
      index: true,
    },
  },
  {
    timestamps: true,
    collection: 'maintenanceRequests',
  }
);

// Compound indexes for dashboard queries and maintenance tracking
maintenanceRequestSchema.index({ hostelId: 1, status: 1 });
maintenanceRequestSchema.index({ roomId: 1, status: 1 });
maintenanceRequestSchema.index({ inspectionId: 1, assetId: 1 });

const MaintenanceRequest = mongoose.model('MaintenanceRequest', maintenanceRequestSchema);
export default MaintenanceRequest;
