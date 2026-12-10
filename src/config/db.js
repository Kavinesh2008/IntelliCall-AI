import dns from 'node:dns';
import mongoose from 'mongoose';
import { env } from './env.js';

let listenersRegistered = false;
let pendingConnectionPromise = null;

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
    console.error('[DB] MongoDB connection error:', error.message);
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('[DB] MongoDB disconnected');
  });

  listenersRegistered = true;
};

/**
 * Connects to MongoDB Atlas using Mongoose with duplicate-connection prevention,
 * pool sizing, and optional dbName override (used for isolated test DBs).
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

  // Fallback for Windows/Node environments where c-ares defaults to 127.0.0.1 and refuses SRV lookups
  if (
    env.mongoUri.startsWith('mongodb+srv://') &&
    dns.getServers().every((server) => server === '127.0.0.1' || server === '::1')
  ) {
    dns.setServers(['8.8.8.8', '1.1.1.1']);
  }

  mongoose.set('strictQuery', true);
  registerConnectionListeners();

  pendingConnectionPromise = mongoose.connect(env.mongoUri, {
    dbName: targetDbName,
    maxPoolSize: 20,
    minPoolSize: 2,
    serverSelectionTimeoutMS: 5000,
    socketTimeoutMS: 45000,
  });

  try {
    return await pendingConnectionPromise;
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
