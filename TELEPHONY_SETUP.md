# IntelliCall AI — Telephony & Calling Setup (`MOCK` & Exotel)

## 1. Architecture
```
React Frontend ──> Express Backend (/api/v1/calls)
                       │
                       ├── TELEPHONY_PROVIDER=mock    ──> MockTelephonyProvider (isSimulated: true)
                       └── TELEPHONY_PROVIDER=exotel  ──> ExotelProvider (Exotel v1 REST API)
                                                               │
                                              Webhooks ◄───────┘ (/api/v1/telephony/webhooks/exotel/*)
```
The React frontend never receives Exotel API keys or tokens.

## 2. Free Development Mode (`TELEPHONY_PROVIDER=mock`)
- Enabled by default (`TELEPHONY_PROVIDER=mock`).
- Every call record created under this mode sets `provider: "MOCK"` and `isSimulated: true`.
- Simulate call lifecycle transitions and delayed recording metadata via:
  - `POST /api/v1/calls/:callId/simulate-status` with `{ "status": "COMPLETED", "durationSeconds": 95, "simulateRecording": true }`.
- Analytics & BI reports exclude simulated calls by default (`includeSimulated=false`).

## 3. Optional Real Telephony (`TELEPHONY_PROVIDER=exotel`)
1. Set in `.env`:
   ```env
   TELEPHONY_PROVIDER=exotel
   EXOTEL_API_KEY=your_api_key
   EXOTEL_API_TOKEN=your_api_token
   EXOTEL_ACCOUNT_SID=your_account_sid
   EXOTEL_CALLER_ID=your_exophone
   EXOTEL_BASE_URL=https://api.exotel.com
   EXOTEL_WEBHOOK_SECRET=your_random_webhook_secret
   ```
2. Configure Exotel status callback & incoming call applet URLs to point to:
   - Status callback: `POST https://<your-domain>/api/v1/telephony/webhooks/exotel/status`
   - Incoming call webhook: `POST https://<your-domain>/api/v1/telephony/webhooks/exotel/incoming`
   - Include header `x-exotel-webhook-secret: <EXOTEL_WEBHOOK_SECRET>` (or HMAC-SHA256 signature header `x-exotel-signature`).

## 4. Webhook Reliability & Recording Security
- **Validation & Rate Limiting:** `/api/v1/telephony/webhooks/:provider/status` and `/incoming` enforce `webhookRateLimiter` (120 req/min/IP) and strict Zod schema validation (`statusWebhookValidator`, `incomingWebhookValidator`).
- **Mock Webhook Protection:** Simulated `mock` webhooks are disabled when `NODE_ENV=production` (`403`) and require `x-mock-webhook-secret` matching `MOCK_WEBHOOK_SECRET` (via `crypto.timingSafeEqual`) when set.
- **Tenant-Safe Incoming Routing:** Routing by `branchCode` requires `organizationCode` (`400` otherwise). Phone-only routing returns `409 Conflict` if multiple branches share a destination number.
- **Idempotency:** Duplicate webhooks with matching `eventKey` are acknowledged without duplicating call updates or follow-ups.
- **Out-of-Order Protection:** `CALL_STATUS_RANK` prevents stale events (e.g., `RINGING`) from overwriting terminal states (`COMPLETED`, `FAILED`).
- **Recording Storage:** Raw audio is never stored in MongoDB. `CallRecording` stores internal `storageRef` (`select: false`, stripped from JSON) and `GET /api/v1/calls/:callId/recording` issues a 300-second HMAC-signed access token only to authorized users.
- **Compliance:** Recording is enabled only when `organization.settings.callRecordingEnabled === true`, `branch.settings.callRecordingEnabled === true`, and `recordingConsent === true`.
