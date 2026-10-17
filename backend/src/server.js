import dotenv from 'dotenv';
dotenv.config();

import app from './app.js';
import { connectDB, disconnectDB } from './config/mongodb.js';
import { initFirebase } from './config/firebase.js';
import { initCloudinary } from './config/cloudinary.js';

const PORT = parseInt(process.env.PORT, 10) || 3000;

async function startServer() {
  try {
    console.log('[HoME Backend] Initializing services...');

    // Initialize Firebase Admin SDK
    initFirebase();

    // Initialize Cloudinary SDK
    initCloudinary();

    // Connect to MongoDB
    await connectDB();

    const server = app.listen(PORT, () => {
      console.log(`[HoME Backend] Server running on http://localhost:${PORT}`);
      console.log(`[HoME Backend] Health check available at: http://localhost:${PORT}/api/health`);
    });

    // Graceful Shutdown Handling
    const shutdown = async (signal) => {
      console.log(`\n[HoME Backend] Received ${signal}. Shutting down gracefully...`);
      server.close(async () => {
        console.log('[HoME Backend] HTTP server closed.');
        try {
          await disconnectDB();
        } catch (dbErr) {
          console.error('[HoME Backend] Error during database disconnect:', dbErr.message);
        }
        process.exit(0);
      });

      // Force exit after 10 seconds if not gracefully closed
      setTimeout(() => {
        console.error('[HoME Backend] Forced shutdown after timeout.');
        process.exit(1);
      }, 10000);
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (error) {
    console.error('[HoME Backend] Fatal server initialization failure:', error.message);
    process.exit(1);
  }
}

// Start only if run directly
if (process.env.NODE_ENV !== 'test') {
  startServer();
}

export default app;
