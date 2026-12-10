import mongoose from 'mongoose';
import { connectDB, disconnectDB } from '../../src/config/db.js';
import { env } from '../../src/config/env.js';

/**
 * Ensures tests never accidentally connect to or wipe the primary intelliCallDB database.
 */
export const assertSafeTestDatabaseName = (dbName) => {
  if (!dbName || typeof dbName !== 'string') {
    throw new Error('Test database name is missing.');
  }
  if (dbName === 'intelliCallDB' || !dbName.endsWith('_test')) {
    throw new Error(
      `Unsafe test database '${dbName}'. Integration tests must target a '*_test' database (e.g., intelliCallDB_test).`
    );
  }
  return dbName;
};

export const assertActiveTestDatabase = () => {
  const activeName = mongoose.connection.name;
  assertSafeTestDatabaseName(activeName);
};

export const connectTestDB = async () => {
  const targetDb = assertSafeTestDatabaseName(
    process.env.TEST_DB_NAME || env.testDbName || 'intelliCallDB_test'
  );
  process.env.DB_NAME = targetDb;
  await connectDB(targetDb);
  assertActiveTestDatabase();
  return mongoose.connection;
};

export const disconnectTestDB = async () => {
  await disconnectDB();
};
