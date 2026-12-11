# Asterisk PBX & WebRTC Telecalling Setup Guide (IntelliCall AI)

This guide covers configuring an external Asterisk PBX (PJSIP + ARI + WSS + MixMonitor) for browser-to-browser internal calling and centralized PSTN calling with IntelliCall AI.

> **Important:** Do NOT commit Asterisk passwords or `.env` secrets to source control. All Asterisk ARI/AMI/PJSIP passwords are stored server-side only and are never returned to non-admin or public clients.

---

## 1. Architecture Overview

- **Browser Client (`frontend/src/services/telephony/webrtcClient.ts`)**: Uses `sip.js` over secure WebSocket (`WSS`, port `8089`) with ICE/STUN and DTLS-SRTP media encryption.
- **Backend API (`src/services/telephonyConfig.service.js`, `src/integrations/telephony/AsteriskProvider.js`)**:
  - `SUPER_ADMIN` manages central Asterisk ARI/AMI/WSS connection settings and configures **strictly TWO central virtual numbers**: one **Inbound Line** (`centralInboundNumber`) and one **Outbound Caller ID** (`centralOutboundNumber`).
  - `SUPER_ADMIN` and `BRANCH_ADMIN` generate/assign unique 4-digit PJSIP extensions (`1001`, `1002`, ...) to employees inside their authorized scope.
  - Each logged-in employee retrieves only their own WebRTC registration credentials (`GET /api/v1/telephony/my-extension`).
- **Real-Time Signaling (`src/realtime/socketServer.js`)**: JWT-authenticated WebSocket endpoint `/ws` handles instant incoming call banners, live call status events, and notifications.

---

## 2. Asterisk Configuration Templates

Ready-to-customize configuration templates live in `asterisk-config/`:

| Template File | Destination on Asterisk Host | Purpose |
| :--- | :--- | :--- |
| `asterisk-config/http.conf.template` | `/etc/asterisk/http.conf` | Enables ARI HTTP (`8088`) and WebRTC WSS (`8089`) |
| `asterisk-config/pjsip.conf.template` | `/etc/asterisk/pjsip.conf` | Defines `transport-wss`, `transport-udp`, and DTLS WebRTC endpoints |
| `asterisk-config/extensions.conf.template` | `/etc/asterisk/extensions.conf` | Internal extension routing (`_1XXX`), central outbound trunk, inbound Stasis routing, and `MixMonitor` recording |
| `asterisk-config/ari.conf.template` | `/etc/asterisk/ari.conf` | Enables ARI user authentication for `AsteriskProvider` |
| `asterisk-config/manager.conf.template` | `/etc/asterisk/manager.conf` | Local/VPC-restricted AMI monitoring access |

---

## 3. Generating Per-Employee PJSIP Endpoints

1. Log in as `SUPER_ADMIN` in the frontend and open **Telephony & PBX** (`/telephony-config`).
2. Save the **Central Inbound Number** and **Central Outbound Number** (strictly two numbers org-wide).
3. Enter your **Asterisk ARI Base URL**, **ARI Username/Password**, **WSS URL** (`wss://pbx.yourdomain.com:8089/ws`), and **SIP Domain**, then click **Test Asterisk ARI** to verify live connectivity (`/ari/asterisk/info`).
4. Assign unique extensions (`1001`, `1002`, ...) to active employees.
5. Click **PJSIP Endpoints Conf** to download/copy the generated PJSIP blocks (`GET /api/v1/telephony/asterisk/pjsip-config`).

---

## 4. Environment Variables (`.env`)

Optional server-level fallbacks (per-organization DB settings in `TelephonyConfig` override or complement these):

- `TELEPHONY_PROVIDER=mock` (`mock`, `asterisk`, or `exotel`)
- `ASTERISK_ARI_URL=http://127.0.0.1:8088`
- `ASTERISK_ARI_USERNAME=intellicall_ari`
- `ASTERISK_ARI_PASSWORD=`
- `ASTERISK_WSS_URL=wss://localhost:8089/ws`
- `ASTERISK_SIP_DOMAIN=localhost`
- `ASTERISK_WEBHOOK_SECRET=`
- `STORAGE_PROVIDER=local-ref` (`local-ref`, `local-fs`, or `s3`)
- `STORAGE_LOCAL_PATH=uploads/recordings`
