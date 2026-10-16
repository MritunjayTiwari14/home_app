import mongoose from 'mongoose';

/**
 * Connect to MongoDB database
 * @param {string} [uri] Optional URI override for testing
 * @returns {Promise<typeof mongoose>}
 */
export async function connectDB(uri = process.env.MONGODB_URI) {
  if (!uri) {
    throw new Error('MONGODB_URI environment variable is not defined');
  }

  // Prevent reconnecting if already connected
  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }

  try {
    await mongoose.connect(uri, {
      autoIndex: true, // Build indexes automatically in development
    });
    console.log(`[MongoDB] Connected successfully to: ${mongoose.connection.host}/${mongoose.connection.name}`);
    return mongoose;
  } catch (error) {
    if (error.message?.includes('ECONNREFUSED')) {
      console.error(`\n[MongoDB Connection Error] Could not connect to MongoDB at: ${uri}`);
      console.error('Troubleshooting:');
      console.error('  1. If running locally, make sure your MongoDB server is started (e.g. mongod).');
      console.error('  2. If using MongoDB Atlas, configure MONGODB_URI in backend/.env with your Atlas connection string:');
      console.error('     MONGODB_URI=mongodb+srv://<user>:<password>@cluster0.mongodb.net/home_management?retryWrites=true&w=majority\n');
    } else {
      console.error('[MongoDB] Connection error:', error.message);
    }
    throw error;
  }
}

/**
 * Disconnect cleanly from MongoDB
 */
export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    console.log('[MongoDB] Disconnected successfully');
  }
}

/**
 * Helper to run operations within a MongoDB transaction.
 * If the current MongoDB deployment is a standalone node that does not support transactions,
 * it catches that specific error and safely executes the operations sequentially.
 * 
 * @param {Function} callback Function receiving the session: async (session) => result
 * @returns {Promise<any>} Result of callback
 */
export async function runInTransaction(callback) {
  // If not connected to a live MongoDB instance (e.g. during mock/unit testing), execute callback directly
  if (mongoose.connection.readyState !== 1) {
    return await callback(null);
  }

  let session = null;
  try {
    session = await mongoose.startSession();
    let result;
    await session.withTransaction(async () => {
      result = await callback(session);
    });
    return result;
  } catch (error) {
    // If the deployment does not support transactions (e.g. standalone local Mongo), execute without transaction
    const isTransactionUnsupported = 
      error.message?.includes('Transactions are not supported') || 
      error.message?.includes('replica set') ||
      error.codeName === 'IllegalOperation' ||
      error.code === 20;

    if (isTransactionUnsupported) {
      console.warn('[MongoDB] Deployment does not support transactions (replica set required). Executing without transaction.');
      return await callback(null);
    }
    throw error;
  } finally {
    if (session) {
      await session.endSession();
    }
  }
}
