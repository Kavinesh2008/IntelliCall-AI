import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { describe, it } from 'node:test';
import mongoose from 'mongoose';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET =
  process.env.JWT_SECRET || 'unit_test_jwt_secret_minimum_32_characters';
process.env.MONGO_URI =
  process.env.MONGO_URI || 'mongodb://localhost:27017/intelliCallDB_test';

const { env } = await import('../../src/config/env.js');
const { CALL_STATUS, TELEPHONY_PROVIDERS } = await import(
  '../../src/constants/call.js'
);
const { MockTelephonyProvider } = await import(
  '../../src/integrations/telephony/MockTelephonyProvider.js'
);
const { ExotelProvider } = await import(
  '../../src/integrations/telephony/ExotelProvider.js'
);
const {
  getTelephonyProvider,
  getTelephonyProviderStatus,
} = await import('../../src/integrations/telephony/TelephonyFactory.js');
const { storageProvider } = await import(
  '../../src/integrations/storage/StorageProvider.js'
);
const { CallRecording } = await import(
  '../../src/models/CallRecording.model.js'
);
const { validate } = await import('../../src/middlewares/validate.middleware.js');
const {
  initiateCallValidator,
  submitCallOutcomeValidator,
  statusWebhookValidator,
  incomingWebhookValidator,
} = await import('../../src/validators/call.validator.js');
const { createTaskValidator } = await import(
  '../../src/validators/task.validator.js'
);

const runMiddleware = (middleware, req) =>
  new Promise((resolve) => {
    middleware(req, {}, (err) => resolve(err || null));
  });

describe('Unit: Phases 10-13 Telephony, Exotel Adapter, Storage, Follow-ups & Tasks', () => {
  it('defaults to MOCK provider clearly flagged isSimulated=true', async () => {
    const status = getTelephonyProviderStatus();
    assert.equal(status.activeProvider, TELEPHONY_PROVIDERS.MOCK);
    assert.equal(status.isSimulated, true);

    const mock = getTelephonyProvider('MOCK');
    assert.ok(mock instanceof MockTelephonyProvider);
    const call = await mock.initiateCall({
      callerNumber: '+918011112222',
      customerNumber: '+919876543210',
      record: true,
    });
    assert.equal(call.isSimulated, true);
    assert.equal(call.status, CALL_STATUS.INITIATED);
    assert.match(call.providerCallSid, /^MOCK_SID_/);

    const processed = mock.processCallStatus({
      providerCallSid: call.providerCallSid,
      status: 'completed',
      durationSeconds: 75,
      simulateRecording: true,
    });
    assert.equal(processed.status, CALL_STATUS.COMPLETED);
    assert.ok(processed.recordingSid);
  });

  it('refuses real Exotel calls when credentials are missing and verifies webhook HMAC signatures', async () => {
    const exotel = new ExotelProvider();
    const prevKey = env.exotel.apiKey;
    const prevToken = env.exotel.apiToken;
    const prevSid = env.exotel.accountSid;
    try {
      env.exotel.apiKey = '';
      env.exotel.apiToken = '';
      env.exotel.accountSid = '';

      assert.equal(exotel.isSimulated, false);
      assert.equal(exotel.isConfigured(), false);

      await assert.rejects(
        () =>
          exotel.initiateCall({
            callerNumber: '+918011112222',
            customerNumber: '+919876543210',
          }),
        (err) => err.statusCode === 503
      );
    } finally {
      env.exotel.apiKey = prevKey;
      env.exotel.apiToken = prevToken;
      env.exotel.accountSid = prevSid;
    }

    const prevSecret = env.exotel.webhookSecret;
    env.exotel.webhookSecret = 'super_secret_webhook_key';
    const rawBody = Buffer.from('{"CallSid":"EXO123","Status":"completed"}');
    const validSig = crypto
      .createHmac('sha256', 'super_secret_webhook_key')
      .update(rawBody)
      .digest('hex');

    assert.equal(
      exotel.verifyWebhookSignature({
        headers: { 'x-exotel-signature': validSig },
        rawBody,
      }),
      true
    );
    assert.equal(
      exotel.verifyWebhookSignature({
        headers: { 'x-exotel-signature': 'tampered' },
        rawBody,
      }),
      false
    );
    env.exotel.webhookSecret = prevSecret;
  });

  it('signs/verifies short-lived recording tokens and hides storageRef from JSON output', () => {
    const recordingId = new mongoose.Types.ObjectId().toString();
    const actorId = new mongoose.Types.ObjectId().toString();
    const grant = storageProvider.generateShortLivedAccessToken({
      recordingId,
      actorId,
      ttlSeconds: 120,
    });

    const verified = storageProvider.verifyShortLivedAccessToken(grant.token);
    assert.equal(verified.recordingId, recordingId);
    assert.equal(verified.actorId, actorId);
    assert.equal(
      storageProvider.verifyShortLivedAccessToken(`${grant.token}tamper`),
      null
    );

    const recDoc = new CallRecording({
      organizationId: new mongoose.Types.ObjectId(),
      branchId: new mongoose.Types.ObjectId(),
      callId: new mongoose.Types.ObjectId(),
      provider: TELEPHONY_PROVIDERS.MOCK,
      isSimulated: true,
      storageRef: 'ref://local-ref/secret-pointer',
    });
    assert.equal(recDoc.toJSON().storageRef, undefined);
  });

  it('validates call, outcome, and task payloads strictly', async () => {
    const badCall = { params: {}, query: {}, body: { leadId: 'bad-id' } };
    assert.equal(
      (await runMiddleware(validate(initiateCallValidator), badCall)).statusCode,
      400
    );

    const okOutcome = {
      params: { callId: new mongoose.Types.ObjectId().toString() },
      query: {},
      body: { outcome: 'CALLBACK_REQUESTED', notes: 'Call back at 4 PM' },
    };
    assert.equal(
      await runMiddleware(validate(submitCallOutcomeValidator), okOutcome),
      null
    );

    const badTask = {
      params: {},
      query: {},
      body: { title: 'A', dueDate: 'invalid-date' },
    };
    assert.equal(
      (await runMiddleware(validate(createTaskValidator), badTask)).statusCode,
      400
    );
  });

  it('enforces MockTelephonyProvider secret checks (timingSafeEqual) and production rejection', () => {
    const mock = new MockTelephonyProvider();
    const prevSecret = process.env.MOCK_WEBHOOK_SECRET;
    const prevNodeEnv = process.env.NODE_ENV;

    try {
      process.env.NODE_ENV = 'test';
      process.env.MOCK_WEBHOOK_SECRET = 'mock_secret_12345';

      assert.equal(
        mock.verifyWebhookSignature({
          headers: { 'x-mock-webhook-secret': 'mock_secret_12345' },
        }),
        true
      );
      assert.equal(
        mock.verifyWebhookSignature({
          headers: { 'x-mock-webhook-secret': 'wrong_secret' },
        }),
        false
      );
      assert.equal(mock.verifyWebhookSignature({ headers: {} }), false);

      process.env.NODE_ENV = 'production';
      assert.equal(
        mock.verifyWebhookSignature({
          headers: { 'x-mock-webhook-secret': 'mock_secret_12345' },
        }),
        false
      );
    } finally {
      if (prevSecret === undefined) delete process.env.MOCK_WEBHOOK_SECRET;
      else process.env.MOCK_WEBHOOK_SECRET = prevSecret;
      process.env.NODE_ENV = prevNodeEnv;
    }
  });

  it('validates telephony status and incoming webhook payloads via Zod', async () => {
    const okStatus = {
      params: { provider: 'mock' },
      query: {},
      body: { CallSid: 'MOCK_SID_1', status: 'completed', durationSeconds: 20 },
    };
    assert.equal(
      await runMiddleware(validate(statusWebhookValidator), okStatus),
      null
    );

    const missingStatus = {
      params: { provider: 'mock' },
      query: {},
      body: { CallSid: 'MOCK_SID_1' },
    };
    assert.equal(
      (await runMiddleware(validate(statusWebhookValidator), missingStatus))
        .statusCode,
      400
    );

    const badProvider = {
      params: { provider: 'unknown_tel' },
      query: {},
      body: { CallSid: 'MOCK_SID_1', status: 'completed' },
    };
    assert.equal(
      (await runMiddleware(validate(statusWebhookValidator), badProvider))
        .statusCode,
      400
    );

    const branchWithoutOrg = {
      params: { provider: 'mock' },
      query: {},
      body: {
        CallSid: 'IN_1',
        From: '+919876543210',
        To: '+918011112222',
        branchCode: 'MAIN',
      },
    };
    assert.equal(
      (await runMiddleware(validate(incomingWebhookValidator), branchWithoutOrg))
        .statusCode,
      400
    );

    const okIncoming = {
      params: { provider: 'mock' },
      query: {},
      body: {
        CallSid: 'IN_2',
        From: '+919876543210',
        To: '+918011112222',
        organizationCode: 'ACME',
        branchCode: 'MAIN',
      },
    };
    assert.equal(
      await runMiddleware(validate(incomingWebhookValidator), okIncoming),
      null
    );
  });
});
