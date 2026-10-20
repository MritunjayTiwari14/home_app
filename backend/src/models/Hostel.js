import mongoose from 'mongoose';

const hostelSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Hostel name is required'],
      trim: true,
      index: true,
    },
    hostelId: {
      type: String,
      trim: true,
      sparse: true,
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
    collection: 'hostels',
  }
);

const Hostel = mongoose.model('Hostel', hostelSchema);
export default Hostel;
