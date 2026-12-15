import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const envFilePath = path.resolve(__dirname, '../../.env');

dotenv.config({ path: envFilePath });

const parseCorsOrigins = (rawOrigins) => {
  if (!rawOrigins) {
    return ['http://localhost:3000', 'http://localhost:5173'];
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
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '15m',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET || '',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3000',
  backendPublicUrl: process.env.BACKEND_PUBLIC_URL || '',
  invitationExpiresHours: Number(process.env.INVITATION_EXPIRES_HOURS) || 48,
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
  plivo: {
    authId: process.env.PLIVO_AUTH_ID || '',
    authToken: process.env.PLIVO_AUTH_TOKEN || '',
    callerId: process.env.PLIVO_CALLER_ID || '',
    baseUrl: process.env.PLIVO_BASE_URL || 'https://api.plivo.com',
    webhookSecret: process.env.PLIVO_WEBHOOK_SECRET || '',
  },
  asterisk: {
    ariBaseUrl: process.env.ASTERISK_ARI_URL || '',
    ariUsername: process.env.ASTERISK_ARI_USERNAME || '',
    ariPassword: process.env.ASTERISK_ARI_PASSWORD || '',
    ariAppName: process.env.ASTERISK_ARI_APP || 'intellicall-stasis',
    amiHost: process.env.ASTERISK_AMI_HOST || '',
    amiPort: Number(process.env.ASTERISK_AMI_PORT) || 5038,
    amiUsername: process.env.ASTERISK_AMI_USERNAME || '',
    amiPassword: process.env.ASTERISK_AMI_PASSWORD || '',
    wsUrl: process.env.ASTERISK_WSS_URL || '',
    sipDomain: process.env.ASTERISK_SIP_DOMAIN || '',
    stunServer: process.env.ASTERISK_STUN_SERVER || 'stun:stun.l.google.com:19302',
    turnServer: process.env.ASTERISK_TURN_SERVER || '',
    turnUsername: process.env.ASTERISK_TURN_USERNAME || '',
    turnPassword: process.env.ASTERISK_TURN_PASSWORD || '',
    webhookSecret: process.env.ASTERISK_WEBHOOK_SECRET || '',
    recordingBasePath: process.env.ASTERISK_RECORDING_PATH || '/var/spool/asterisk/monitor',
  },
  sipTrunk: {
    name: process.env.SIP_TRUNK_NAME || '',
    host: process.env.SIP_TRUNK_HOST || '',
    username: process.env.SIP_TRUNK_USERNAME || '',
    password: process.env.SIP_TRUNK_PASSWORD || '',
  },
  storage: {
    provider: (process.env.STORAGE_PROVIDER || 'local-ref').toLowerCase(),
    localPath: process.env.STORAGE_LOCAL_PATH || 'uploads/recordings',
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
    provider: (process.env.EMAIL_PROVIDER || (process.env.EMAIL_HOST || process.env.SMTP_HOST ? 'smtp' : '')).toLowerCase(),
    smtpHost: process.env.EMAIL_HOST || process.env.SMTP_HOST || '',
    smtpPort: Number(process.env.EMAIL_PORT || process.env.SMTP_PORT) || 587,
    smtpUser: process.env.EMAIL_USER || process.env.SMTP_USER || '',
    smtpPassword: process.env.EMAIL_PASSWORD || process.env.SMTP_PASSWORD || '',
    from: process.env.EMAIL_FROM || process.env.SMTP_FROM || 'no-reply@intellicall.ai',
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
