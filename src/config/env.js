import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const envFilePath = path.resolve(__dirname, '../../.env');

dotenv.config({ path: envFilePath });

const parseCorsOrigins = (rawOrigins) => {
  if (!rawOrigins) {
    return ['http://localhost:3000'];
  }
  return rawOrigins
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
};

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGO_URI || '',
  dbName: process.env.DB_NAME || 'intelliCallDB',
  testDbName: process.env.TEST_DB_NAME || 'intelliCallDB_test',
  corsOrigins: parseCorsOrigins(process.env.CORS_ORIGIN),
  jwtSecret: process.env.JWT_SECRET || '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1d',
  bootstrapAdminKey: process.env.BOOTSTRAP_ADMIN_KEY || '',
  resetTokenExpiresMinutes: Number(process.env.RESET_TOKEN_EXPIRES_MINUTES) || 15,
  telephonyProvider: (process.env.TELEPHONY_PROVIDER || 'mock').toLowerCase(),
  exotel: {
    apiKey: process.env.EXOTEL_API_KEY || '',
    apiToken: process.env.EXOTEL_API_TOKEN || '',
    accountSid: process.env.EXOTEL_ACCOUNT_SID || '',
    callerId: process.env.EXOTEL_CALLER_ID || '',
    baseUrl: process.env.EXOTEL_BASE_URL || 'https://api.exotel.com',
    webhookSecret: process.env.EXOTEL_WEBHOOK_SECRET || '',
  },
  storage: {
    provider: (process.env.STORAGE_PROVIDER || 'local-ref').toLowerCase(),
    bucket: process.env.STORAGE_BUCKET || '',
    accessKey: process.env.STORAGE_ACCESS_KEY || '',
    secretKey: process.env.STORAGE_SECRET_KEY || '',
    recordingRetentionDays: Number(process.env.RECORDING_RETENTION_DAYS) || 90,
  },
  ai: {
    provider: (process.env.AI_PROVIDER || '').toLowerCase(),
    apiKey: process.env.AI_API_KEY || '',
    baseUrl: process.env.AI_BASE_URL || 'https://api.openai.com/v1',
    model: process.env.AI_MODEL || 'gpt-4o-mini',
    transcriptionModel: process.env.AI_TRANSCRIPTION_MODEL || 'whisper-1',
  },
  email: {
    provider: (process.env.EMAIL_PROVIDER || '').toLowerCase(),
    smtpHost: process.env.SMTP_HOST || '',
    smtpPort: Number(process.env.SMTP_PORT) || 587,
    smtpUser: process.env.SMTP_USER || '',
    smtpPassword: process.env.SMTP_PASSWORD || '',
    from: process.env.SMTP_FROM || 'no-reply@intellicall.ai',
  },
  enableDevJobScheduler: process.env.ENABLE_DEV_JOB_SCHEDULER === 'true',
};

export const validateEnv = () => {
  const missing = [];

  if (!env.mongoUri) {
    missing.push('MONGO_URI');
  }

  if (!env.jwtSecret || env.jwtSecret.length < 16) {
    missing.push('JWT_SECRET (minimum 16 characters)');
  }

  if (missing.length > 0) {
    throw new Error(
      `Missing or invalid required environment variable(s): ${missing.join(', ')}. ` +
        'Copy .env.example to .env and configure your credentials.'
    );
  }
};
