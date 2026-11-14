import dotenv from 'dotenv';
import mongoose from 'mongoose';
import Hostel from '../src/models/Hostel.js';
import Room from '../src/models/Room.js';
import Asset from '../src/models/Asset.js';

dotenv.config();

async function seedAbheriHostel() {
  console.log('Connecting to MongoDB...');
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Connected to MongoDB successfully.');

  let abheri = await Hostel.findOne({ name: /^Abheri$/i });
  if (!abheri) {
    abheri = await Hostel.create({
      name: 'Abheri',
      hostelId: 'ABHERI',
      isActive: true,
    });
    console.log(`[Created] Hostel 'Abheri' with ID: ${abheri._id}`);
  } else {
    console.log(`[Found] Hostel 'Abheri' already exists with ID: ${abheri._id}`);
  }

  // Sample rooms for Abheri
  const sampleRooms = ['A-101', 'A-102', 'A-103', 'A-201', 'A-202'];
  const standardAssets = [
    { name: 'ceiling fan', quantity: 1, condition: 'WORKING' },
    { name: 'tube light', quantity: 2, condition: 'WORKING' },
    { name: 'study table', quantity: 2, condition: 'WORKING' },
    { name: 'study chair', quantity: 2, condition: 'WORKING' },
    { name: 'cot', quantity: 2, condition: 'WORKING' },
    { name: 'cupboard', quantity: 2, condition: 'WORKING' },
  ];

  for (const roomNum of sampleRooms) {
    let room = await Room.findOne({ hostelId: abheri._id, roomNumber: roomNum });
    if (!room) {
      room = await Room.create({
        hostelId: abheri._id,
        roomNumber: roomNum,
        assignedStudentIds: [`CS24B0${roomNum.replace(/\D/g, '').slice(-2)}`],
        isActive: true,
      });
      console.log(`[Created] Room ${roomNum} in Abheri (ID: ${room._id})`);

      for (const assetDef of standardAssets) {
        await Asset.create({
          hostelId: abheri._id,
          roomId: room._id,
          name: assetDef.name,
          quantity: assetDef.quantity,
          condition: assetDef.condition,
          isActive: true,
        });
      }
      console.log(`  └─ Populated standard room assets for ${roomNum}`);
    } else {
      console.log(`[Found] Room ${roomNum} already exists in Abheri.`);
    }
  }

  console.log('\n=============================================');
  console.log(`Hostel '${abheri.name}' is fully ready for testing!`);
  console.log(`Hostel ObjectId: ${abheri._id}`);
  console.log('=============================================\n');

  await mongoose.disconnect();
}

seedAbheriHostel().catch((err) => {
  console.error('Failed to seed hostel:', err);
  process.exit(1);
});

