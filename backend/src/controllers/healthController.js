import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { getDbStatus } from '../config/db.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getHealth = asyncHandler(async (_req, res) => {
  const dbStatus = getDbStatus();
  let pingOk = false;

  if (dbStatus.connected && mongoose.connection.db) {
    try {
      await mongoose.connection.db.admin().ping();
      pingOk = true;
    } catch {
      pingOk = false;
    }
  }

  const isHealthy = dbStatus.connected && pingOk;

  res.status(isHealthy ? 200 : 503).json({
    success: isHealthy,
    service: 'Smart Hostel Mess Management API',
    version: '1.0.0',
    environment: env.NODE_ENV,
    currency: env.DEFAULT_CURRENCY,
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
    database: {
      ...dbStatus,
      pingOk,
    },
  });
});
