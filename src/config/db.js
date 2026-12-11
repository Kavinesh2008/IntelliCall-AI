import dns from 'node:dns';
import mongoose from 'mongoose';
import { env } from './env.js';

let listenersRegistered = false;
let pendingConnectionPromise = null;

const sanitizeMongoErrorText = (text) =>
  String(text || '').replace(/mongodb(?:\+srv)?:\/\/[^\s@]+@/gi, 'mongodb+srv://[REDACTED]@');

export const formatSafeConnectionError = (error) => {
  if (!error) return { name: 'UnknownError', code: null, message: 'Unknown database error', shards: [] };

  const shards = [];
  if (error.reason?.servers instanceof Map) {
    for (const [host, desc] of error.reason.servers.entries()) {
      shards.push({
        host,
        type: desc?.type || 'Unknown',
        errorName: desc?.error?.name || null,
        errorCode: desc?.error?.code || null,
        errorMessage: desc?.error?.message
          ? sanitizeMongoErrorText(desc.error.message)
          : null,
      });
    }
  }

  return {
    name: error.name || 'Error',
    code: error.code || null,
    topologyType: error.reason?.type || null,
    message: sanitizeMongoErrorText(error.message),
    shards,
  };
};

const ensureSrvDnsResolution = async (mongoUri) => {
  if (!mongoUri.startsWith('mongodb+srv://')) {
    return;
  }

  const hostMatch = mongoUri.match(/^mongodb\+srv:\/\/[^@]+@([^/?]+)/i);
  const srvHost = hostMatch?.[1];
  const currentServers = dns.getServers();
  const isLoopbackOnly =
    currentServers.length > 0 &&
    currentServers.every((s) => s === '127.0.0.1' || s === '::1');

  if (isLoopbackOnly) {
    dns.setServers(['8.8.8.8', '1.1.1.1']);
    return;
  }

  if (!srvHost) return;

  try {
    await dns.promises.resolveSrv(`_mongodb._tcp.${srvHost}`);
  } catch (dnsErr) {
    if (['ECONNREFUSED', 'ETIMEOUT', 'EREFUSED'].includes(dnsErr?.code)) {
      dns.setServers(['8.8.8.8', '1.1.1.1']);
    }
  }
};

const registerConnectionListeners = () => {
  if (listenersRegistered) {
    return;
  }

  mongoose.connection.on('connected', () => {
    console.info(
      `[DB] Connected to MongoDB Atlas database: ${mongoose.connection.name}`
    );
  });

  mongoose.connection.on('reconnected', () => {
    console.info(
      `[DB] Reconnected to MongoDB Atlas database: ${mongoose.connection.name}`
    );
  });

  mongoose.connection.on('error', (error) => {
    const safe = formatSafeConnectionError(error);
    console.error(`[DB] MongoDB connection error (${safe.name}${safe.code ? `/${safe.code}` : ''}): ${safe.message}`);
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('[DB] MongoDB disconnected');
  });

  listenersRegistered = true;
};

/**
 * Connects to MongoDB Atlas using Mongoose with duplicate-connection prevention,
 * pool sizing, SRV DNS check, safe error diagnostics, and optional dbName override.
 */
export const connectDB = async (overrideDbName = null) => {
  if (!env.mongoUri) {
    throw new Error('MONGO_URI is not configured in environment variables.');
  }

  const targetDbName = overrideDbName || env.dbName;

  if (mongoose.connection.readyState === 1) {
    if (mongoose.connection.name === targetDbName) {
      return mongoose.connection;
    }
    await disconnectDB();
  }

  if (mongoose.connection.readyState === 2 && pendingConnectionPromise) {
    return pendingConnectionPromise;
  }

  await ensureSrvDnsResolution(env.mongoUri);

  mongoose.set('strictQuery', true);
  registerConnectionListeners();

  pendingConnectionPromise = mongoose.connect(env.mongoUri, {
    dbName: targetDbName,
    maxPoolSize: 20,
    minPoolSize: 2,
    connectTimeoutMS: 10000,
    serverSelectionTimeoutMS: 15000,
    socketTimeoutMS: 45000,
    family: 4,
  });

  try {
    return await pendingConnectionPromise;
  } catch (error) {
    const safe = formatSafeConnectionError(error);
    console.error('[DB] Connection diagnostic details:', safe);
    throw error;
  } finally {
    pendingConnectionPromise = null;
  }
};

/**
 * Gracefully closes the active MongoDB connection.
 */
export const disconnectDB = async () => {
  pendingConnectionPromise = null;
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
  }
};

export const getDBStatus = () => {
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };

  return {
    state: states[mongoose.connection.readyState] || 'unknown',
    readyState: mongoose.connection.readyState,
    database: mongoose.connection.name || env.dbName,
  };
};
