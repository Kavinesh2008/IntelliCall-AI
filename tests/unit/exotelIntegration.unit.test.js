import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { afterEach, describe, it } from 'node:test';
import { env } from '../../src/config/env.js';
import { CALL_STATUS } from '../../src/constants/call.js';
import { ExotelProvider } from '../../src/integrations/telephony/ExotelProvider.js';
import { incomingWebhookValidator } from '../../src/validators/call.validator.js';

describe('Unit: Exotel Provider & Webhook Security', () => {
  const originalBaseUrl = env.exotel.baseUrl;
  const originalWebhookSecret = env.exotel.webhookSecret;

  afterEach(() => {
    env.exotel.baseUrl = originalBaseUrl;
    env.exotel.webhookSecret = originalWebhookSecret;
  });

  it('normalizes EXOTEL_BASE_URL to origin even if full path was supplied', () => {
    const provider = new ExotelProvider();
    env.exotel.baseUrl = 'https://api.in.exotel.com/v1/Accounts/sece611/Calls/connect.json';
    assert.equal(provider.getOriginUrl(), 'https://api.in.exotel.com');
  });

  it('verifies Exotel webhook secret via header, query param, or HMAC signature', () => {
    const provider = new ExotelProvider();
    env.exotel.webhookSecret = 'exo_test_secret_123';

    assert.equal(
      provider.verifyWebhookSignature({
        headers: { 'x-exotel-webhook-secret': 'exo_test_secret_123' },
      }),
      true
    );

    assert.equal(
      provider.verifyWebhookSignature({
        headers: {},
        query: { secret: 'exo_test_secret_123' },
      }),
      true
    );

    const rawBody = Buffer.from('CallSid=SID123&Status=completed');
    const sig = crypto
      .createHmac('sha256', 'exo_test_secret_123')
      .update(rawBody)
      .digest('hex');

    assert.equal(
      provider.verifyWebhookSignature({
        headers: { 'x-exotel-signature': sig },
        rawBody,
      }),
      true
    );

    assert.equal(
      provider.verifyWebhookSignature({
        headers: {},
        query: { secret: 'wrong' },
      }),
      false
    );
  });

  it('parses Exotel StatusCallback payload and generates idempotent eventKey', () => {
    const provider = new ExotelProvider();
    const parsed = provider.processCallStatus({
      CallSid: 'EXO_SID_999',
      Status: 'completed',
      ConversationDuration: '42',
      RecordingUrl: 'https://recordings.exotel.com/sample.mp3',
      DateUpdated: '2026-12-15 19:00:00',
    });

    assert.equal(parsed.provider, 'EXOTEL');
    assert.equal(parsed.isSimulated, false);
    assert.equal(parsed.providerCallSid, 'EXO_SID_999');
    assert.equal(parsed.status, CALL_STATUS.COMPLETED);
    assert.equal(parsed.durationSeconds, 42);
    assert.equal(parsed.eventKey, 'exotel:EXO_SID_999:completed:2026-12-15 19:00:00');
  });

  it('validates Exotel incoming PassThru webhook payload (CallSid, CallFrom, CallTo, Direction)', () => {
    const valid = incomingWebhookValidator.body.safeParse({
      CallSid: 'EXO_INBOUND_001',
      CallFrom: '+919845099001',
      CallTo: '04447615010',
      Direction: 'incoming',
    });
    assert.equal(valid.success, true);
  });
});
