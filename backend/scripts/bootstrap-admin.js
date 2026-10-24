import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env from backend directory, root directory, or current working directory
dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();

import { connectDB, disconnectDB } from '../src/config/mongodb.js';
import { initFirebase, getFirebaseUser } from '../src/config/firebase.js';
import User from '../src/models/User.js';

async function bootstrapAdmin() {
  console.log('====================================================');
  console.log('  HoME Management System: Admin Bootstrap Script   ');
  console.log('====================================================');

  // Extract UID (ignore flags like --dev)
  const args = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
  const isDevMode = process.argv.includes('--dev') || process.argv.includes('--skip-firebase');
  const adminUid = args[0] || process.env.INITIAL_ADMIN_UID;

  if (!adminUid || !adminUid.trim()) {
    console.error('\n[Error] Missing admin UID!');
    console.error('Usage:');
    console.error('  node backend/scripts/bootstrap-admin.js <FIREBASE_UID>');
    console.error('  OR set INITIAL_ADMIN_UID in your .env file');
    console.error('  (Add --dev to test offline without live Firebase credentials)\n');
    process.exit(1);
  }

  const cleanUid = adminUid.trim();
  console.log(`\nTarget Administrator Firebase UID: ${cleanUid}`);

  try {
    // 1. Initialize Firebase Admin SDK
    console.log('[1/4] Initializing Firebase Admin SDK...');
    const fbApp = initFirebase();

    // 2. Verify account exists in Firebase Authentication
    console.log('[2/4] Verifying account in Firebase Authentication...');
    let firebaseUser = null;

    if (isDevMode) {
      console.warn(`[Warning] --dev flag detected: Skipping remote Firebase Admin verification.`);
      firebaseUser = {
        uid: cleanUid,
        email: process.env.INITIAL_ADMIN_EMAIL || 'admin@iittp.ac.in',
        displayName: 'Hostel Administrator (Dev Bootstrap)',
        phoneNumber: '',
      };
      console.log(`[Dev Mode] Using local admin placeholder: ${firebaseUser.email}`);
    } else {
      if (!fbApp) {
        console.error(`\n[Configuration Error] Firebase Admin SDK could not initialize because credentials are not configured.`);
        console.error('Please configure one of the following in your backend/.env file:');
        console.error('  1. GOOGLE_APPLICATION_CREDENTIALS=./config/serviceAccountKey.json (downloaded from Firebase Console)');
        console.error('  2. FIREBASE_PROJECT_ID=<your-firebase-project-id>');
        console.error('\nIf you are in development and want to provision the MongoDB admin profile without live Firebase credentials, add the --dev flag:');
        console.error(`  node backend/scripts/bootstrap-admin.js ${cleanUid} --dev\n`);
        process.exit(1);
      }

      try {
        firebaseUser = await getFirebaseUser(cleanUid);
        console.log(`[Firebase] Verified user: ${firebaseUser.email || firebaseUser.uid} (Display Name: ${firebaseUser.displayName || 'N/A'})`);
      } catch (fbError) {
        console.error(`\n[Error] Firebase verification failed for UID '${cleanUid}': ${fbError.message}`);
        console.error('\nPlease verify:');
        console.error('  1. The user account has already been created in Firebase Console (Authentication > Users).');
        console.error('  2. The service account key belongs to the same Firebase project.');
        console.error('  3. Or pass --dev if testing locally without remote Firebase verification.');
        process.exit(1);
      }
    }

    // 3. Connect to MongoDB
    console.log('[3/4] Connecting to MongoDB...');
    await connectDB();

    // 4. Create or update User profile in MongoDB
    console.log('[4/4] Provisioning HOSTEL_ADMIN profile in MongoDB...');
    let user = await User.findOne({ firebaseUid: cleanUid });

    if (user) {
      user.role = 'HOSTEL_ADMIN';
      user.isActive = true;
      if (firebaseUser.displayName && !user.displayName) user.displayName = firebaseUser.displayName;
      if (firebaseUser.email && !user.email) user.email = firebaseUser.email;
      if (firebaseUser.phoneNumber && !user.phoneNumber) user.phoneNumber = firebaseUser.phoneNumber;
      await user.save();
      console.log(`[Success] Existing user profile for UID '${cleanUid}' upgraded to HOSTEL_ADMIN.`);
    } else {
      user = await User.create({
        firebaseUid: cleanUid,
        displayName: firebaseUser.displayName || 'System Administrator',
        email: firebaseUser.email || '',
        phoneNumber: firebaseUser.phoneNumber || '',
        role: 'HOSTEL_ADMIN',
        assignedHostelIds: [],
        isActive: true,
      });
      console.log(`[Success] New HOSTEL_ADMIN profile created successfully for UID '${cleanUid}'.`);
    }

    console.log('\n====================================================');
    console.log('  Admin Bootstrap Completed Successfully!           ');
    console.log(`  MongoDB User ID: ${user._id}`);
    console.log(`  Firebase UID:    ${user.firebaseUid}`);
    console.log(`  Role:            ${user.role}`);
    console.log(`  Active Status:   ${user.isActive}`);
    console.log('====================================================\n');

    await disconnectDB();
    process.exit(0);
  } catch (error) {
    console.error('\n[Fatal Error] Bootstrap failed:', error.message);
    try {
      await disconnectDB();
    } catch (_) {}
    process.exit(1);
  }
}

bootstrapAdmin();
