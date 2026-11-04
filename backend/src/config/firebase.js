import { initializeApp, cert, applicationDefault, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import fs from 'fs';
import path from 'path';

let firebaseApp = null;
let authOverride = null;

/**
 * Initialize Firebase Admin SDK
 */
export function initFirebase() {
  if (firebaseApp) {
    return firebaseApp;
  }

  const existingApps = getApps();
  if (existingApps && existingApps.length > 0) {
    firebaseApp = existingApps[0];
    return firebaseApp;
  }

  const credentialsPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  const projectId = process.env.FIREBASE_PROJECT_ID;

  try {
    if (credentialsPath) {
      const resolvedPath = path.isAbsolute(credentialsPath)
        ? credentialsPath
        : path.resolve(process.cwd(), credentialsPath);

      if (fs.existsSync(resolvedPath)) {
        const serviceAccount = JSON.parse(fs.readFileSync(resolvedPath, 'utf8'));
        firebaseApp = initializeApp({
          credential: cert(serviceAccount),
          projectId: serviceAccount.project_id || projectId,
        });
        console.log('[Firebase] Initialized with service account file:', resolvedPath);
        return firebaseApp;
      } else {
        console.warn(`[Firebase] Service account file not found at ${resolvedPath}. Attempting Application Default Credentials.`);
      }
    }

    // Fallback to Application Default Credentials or projectId
    if (projectId) {
      let credentialInstance;
      try {
        credentialInstance = applicationDefault();
      } catch (adcError) {
        // If Application Default Credentials are not set on machine
        console.warn('[Firebase] Application Default Credentials not found in environment.');
      }

      firebaseApp = initializeApp({
        credential: credentialInstance,
        projectId: projectId,
      });
      console.log(`[Firebase] Initialized with Project ID: ${projectId}`);
      return firebaseApp;
    }

    console.warn('[Firebase] Warning: Neither GOOGLE_APPLICATION_CREDENTIALS nor FIREBASE_PROJECT_ID is configured.');
    return null;
  } catch (error) {
    console.error('[Firebase] Initialization error:', error.message);
    return null;
  }
}

/**
 * For testing purposes: allows injecting a mock auth service
 * @param {object|null} mockAuth 
 */
export function setAuthOverride(mockAuth) {
  authOverride = mockAuth;
}

/**
 * Get Firebase Auth instance
 */
export function getFirebaseAuth() {
  if (authOverride) {
    return authOverride;
  }

  if (!firebaseApp) {
    initFirebase();
  }

  const apps = getApps();
  if (!firebaseApp && apps.length > 0) {
    firebaseApp = apps[0];
  }

  if (!firebaseApp) {
    throw new Error('Firebase Admin SDK is not initialized. Please configure credentials.');
  }

  return getAuth(firebaseApp);
}

/**
 * Developer mock tokens ("admin-token", "dev:<uid>", ...) bypass Firebase entirely.
 * They are allowed ONLY when explicitly opted in with ALLOW_DEV_TOKENS=true (or under
 * the automated test runner), and NEVER when NODE_ENV=production. Previously they
 * were enabled whenever NODE_ENV was unset, so a server deployed without NODE_ENV
 * granted admin access to anyone sending "Bearer admin".
 */
export function devTokensAllowed() {
  const env = (process.env.NODE_ENV || '').toLowerCase();
  if (env === 'production') return false;
  if (env === 'test') return true;
  return String(process.env.ALLOW_DEV_TOKENS || '').toLowerCase() === 'true';
}

/**
 * Verify a Firebase ID token
 * @param {string} token 
 * @returns {Promise<import('firebase-admin/auth').DecodedIdToken>}
 */
export async function verifyToken(token) {
  // Injected test double takes precedence over everything else
  if (authOverride?.verifyIdToken) {
    return await authOverride.verifyIdToken(token);
  }

  if (devTokensAllowed() && typeof token === 'string') {
    const cleanToken = token.trim();
    const lowerToken = cleanToken.toLowerCase();

    if (
      lowerToken === 'admin-token' ||
      lowerToken === 'admin' ||
      lowerToken === 'admin-uid' ||
      lowerToken === '111'
    ) {
      return { uid: process.env.INITIAL_ADMIN_UID || '111', email: 'admin@iittp.ac.in' };
    }
    if (
      lowerToken === 'warden-token' ||
      lowerToken === 'warden' ||
      lowerToken === 'warden-uid'
    ) {
      return { uid: 'warden-uid', email: 'warden@iittp.ac.in' };
    }
    if (
      lowerToken === 'security-token' ||
      lowerToken === 'security' ||
      lowerToken === 'security-uid'
    ) {
      return { uid: 'security-uid', email: 'security@iittp.ac.in' };
    }
    if (cleanToken.startsWith('dev:') || cleanToken.startsWith('dev-')) {
      const uid = cleanToken.replace(/^(dev:|dev-)/, '');
      return { uid, email: `${uid}@dev.local` };
    }
  }

  const auth = getFirebaseAuth();
  return await auth.verifyIdToken(token);
}

/**
 * Get user record by Firebase UID
 * @param {string} uid 
 * @returns {Promise<import('firebase-admin/auth').UserRecord>}
 */
export async function getFirebaseUser(uid) {
  if (authOverride?.getUser) {
    return await authOverride.getUser(uid);
  }

  if (devTokensAllowed() && typeof uid === 'string') {
    const cleanUid = uid.trim().toLowerCase();
    if (
      cleanUid === 'admin-uid' ||
      cleanUid === 'warden-uid' ||
      cleanUid === 'security-uid' ||
      cleanUid === '111' ||
      cleanUid === 'admin' ||
      cleanUid === 'warden' ||
      cleanUid === 'security' ||
      cleanUid.startsWith('dev')
    ) {
      return { uid, email: `${uid}@dev.local`, displayName: `Dev ${uid}` };
    }
  }

  const auth = getFirebaseAuth();
  return await auth.getUser(uid);
}
