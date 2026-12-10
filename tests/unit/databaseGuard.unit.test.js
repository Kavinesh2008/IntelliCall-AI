import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET =
  process.env.JWT_SECRET || 'unit_test_jwt_secret_minimum_32_characters';
process.env.MONGO_URI =
  process.env.MONGO_URI || 'mongodb://localhost:27017/intelliCallDB_test';

const { assertSafeTestDatabaseName } = await import(
  '../helpers/testDbGuard.js'
);
const { requireDatabaseConnection } = await import(
  '../../src/middlewares/db.middleware.js'
);
const { getDBStatus } = await import('../../src/config/db.js');

describe('Unit: Database Guard, Readiness Middleware & Test Isolation', () => {
  it('blocks destructive test runs against non-test databases like intelliCallDB', () => {
    assert.throws(
      () => assertSafeTestDatabaseName('intelliCallDB'),
      /Unsafe test database/i
    );
    assert.throws(
      () => assertSafeTestDatabaseName('production_db'),
      /Unsafe test database/i
    );
    assert.equal(
      assertSafeTestDatabaseName('intelliCallDB_test'),
      'intelliCallDB_test'
    );
  });

  it('allows /health through when DB is disconnected and blocks DB routes with 503', () => {
    let healthErr = 'unset';
    requireDatabaseConnection(
      { path: '/health' },
      {},
      (err) => {
        healthErr = err;
      }
    );
    assert.equal(healthErr, undefined);

    let apiErr = null;
    requireDatabaseConnection(
      { path: '/leads' },
      {},
      (err) => {
        apiErr = err;
      }
    );
    assert.equal(apiErr.statusCode, 503);
  });

  it('reports safe database status without exposing connection credentials', () => {
    const status = getDBStatus();
    assert.equal(status.state, 'disconnected');
    assert.equal(status.host, undefined);
    assert.equal(status.mongoUri, undefined);
  });
});
