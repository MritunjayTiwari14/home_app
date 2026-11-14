import dotenv from 'dotenv';
import mongoose from 'mongoose';
import User from '../src/models/User.js';
import Hostel from '../src/models/Hostel.js';

dotenv.config();

async function seedStaff() {
  await mongoose.connect(process.env.MONGODB_URI);

  const abheri = await Hostel.findOne({ name: /^Abheri$/i });
  const hostelIds = abheri ? [abheri._id] : [];

  // 1. Warden
  let warden = await User.findOne({ firebaseUid: 'warden-uid' });
  if (!warden) {
    warden = await User.create({
      firebaseUid: 'warden-uid',
      displayName: 'Abheri Warden',
      email: 'warden@iittp.ac.in',
      role: 'WARDEN',
      assignedHostelIds: hostelIds,
      isActive: true,
    });
    console.log('[Created] Dev Warden profile (firebaseUid: warden-uid, hostel: Abheri)');
  } else {
    warden.assignedHostelIds = hostelIds;
    await warden.save();
    console.log('[Updated] Dev Warden profile');
  }

  // 2. Security
  let security = await User.findOne({ firebaseUid: 'security-uid' });
  if (!security) {
    security = await User.create({
      firebaseUid: 'security-uid',
      displayName: 'Main Gate Security',
      email: 'security@iittp.ac.in',
      role: 'SECURITY',
      assignedHostelIds: hostelIds,
      isActive: true,
    });
    console.log('[Created] Dev Security profile (firebaseUid: security-uid, hostel: Abheri)');
  } else {
    security.assignedHostelIds = hostelIds;
    await security.save();
    console.log('[Updated] Dev Security profile');
  }

  await mongoose.disconnect();
}

seedStaff().catch(console.error);

