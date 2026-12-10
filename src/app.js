import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { requireDatabaseConnection } from './middlewares/db.middleware.js';
import { errorHandler } from './middlewares/error.middleware.js';
import { notFoundHandler } from './middlewares/notFound.middleware.js';
import apiV1Routes from './routes/index.js';

const app = express();

// Trust first proxy hop for accurate rate-limiting IP resolution
app.set('trust proxy', 1);

// Security & HTTP hardening headers
app.use(helmet());

// CORS policy
app.use(
  cors({
    origin: env.corsOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// Request logging (disabled during automated test runs)
if (env.nodeEnv !== 'test') {
  app.use(morgan(env.isProduction ? 'combined' : 'dev'));
}

// Body parsers with payload limits and rawBody capture for webhook HMAC verification
app.use(
  express.json({
    limit: '1mb',
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  })
);
app.use(
  express.urlencoded({
    extended: true,
    limit: '1mb',
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  })
);

// Root endpoint
app.get('/', (_req, res) => {
  res.status(200).json({
    success: true,
    message: 'IntelliCall AI - Enterprise Telecalling ERP & CRM API',
    version: '1.0.0',
    healthCheck: '/api/v1/health',
  });
});

// Versioned API routes (fail fast with 503 if database is disconnected, except /health)
app.use('/api/v1', requireDatabaseConnection, apiV1Routes);

// 404 and centralized error handling
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
