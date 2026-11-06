import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';

// Load environment variables early (both cwd and backend/.env for versatility)
dotenv.config();
dotenv.config({ path: path.resolve(process.cwd(), 'backend/.env') });

// Import Routes
import hostelsRouter from './routes/hostels.js';
import roomsRouter from './routes/rooms.js';
import assetsRouter from './routes/assets.js';
import inspectionsRouter from './routes/inspections.js';
import maintenanceRouter from './routes/maintenance.js';
import reportsRouter from './routes/reports.js';
import usersRouter from './routes/users.js';

// Import Error Handler
import { errorHandler } from './middleware/errorHandler.js';

const app = express();

// Security Middleware
app.use(helmet());

// CORS Configuration
const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((origin) => origin.trim()).filter(Boolean)
  : ['*'];

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (like mobile apps, curl, Postman)
      if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error('Cross-Origin Request Blocked by CORS policy.'));
      }
    },
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    credentials: true,
  })
);

// Body Parsing Middleware
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Root and Base API Endpoints
app.get(['/', '/api'], (req, res) => {
  res.status(200).json({
    name: 'HoME Management System API',
    description: 'Hostel Asset and Maintenance Management System (IIT Tirupati)',
    version: '1.0.0',
    status: 'online',
    endpoints: {
      health: '/api/health',
      hostels: '/api/hostels',
      rooms: '/api/hostels/:hostelId/rooms',
      assets: '/api/rooms/:roomId/assets',
      inspections: '/api/inspections',
      maintenanceRequests: '/api/maintenance-requests',
      reports: {
        roomAssets: '/api/reports/rooms/:roomId/assets',
        hostelInventory: '/api/reports/hostels/:hostelId/inventory',
        maintenance: '/api/reports/maintenance',
      },
      users: '/api/users',
    },
  });
});

// Health Check Endpoint (No sensitive details leaked)
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: Math.floor(process.uptime()),
    service: 'home-management-backend',
  });
});

// API Routes
app.use('/api/hostels', hostelsRouter);
app.use('/api/rooms', roomsRouter);
app.use('/api/assets', assetsRouter);
app.use('/api/inspections', inspectionsRouter);
app.use('/api/maintenance-requests', maintenanceRouter);
app.use('/api/reports', reportsRouter);
app.use('/api/users', usersRouter);

// 404 Handler for Unmatched Endpoints
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: {
      code: 'ROUTE_NOT_FOUND',
      message: `Endpoint ${req.method} ${req.originalUrl} not found.`,
    },
  });
});

// Centralized Error Handling Middleware
app.use(errorHandler);

export default app;
