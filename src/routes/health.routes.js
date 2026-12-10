import { Router } from 'express';
import { getDBStatus } from '../config/db.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { ApiResponse } from '../utils/ApiResponse.js';

const router = Router();

router.get('/', (_req, res) => {
  const dbStatus = getDBStatus();
  const isHealthy = dbStatus.readyState === 1;
  const statusCode = isHealthy
    ? HTTP_STATUS.OK
    : HTTP_STATUS.SERVICE_UNAVAILABLE;

  res.status(statusCode).json(
    new ApiResponse(
      statusCode,
      isHealthy
        ? 'IntelliCall AI backend is healthy'
        : 'Service running, database not connected',
      {
        service: 'intellicall-ai-backend',
        uptimeSeconds: Math.floor(process.uptime()),
        timestamp: new Date().toISOString(),
        database: dbStatus,
      }
    )
  );
});

export default router;
