# IntelliCall AI — Complete Asterisk Telephony & WebRTC Setup Guide

This guide explains how to connect **IntelliCall** to a real **Asterisk PBX** server for **browser-to-browser WebRTC calling** and **browser-to-mobile/landline (PSTN) calling**.

---

## 1. Core Concepts (Beginner Overview)

- **Asterisk:** An open-source PBX (Private Branch Exchange) server that routes calls, handles SIP signaling, bridges audio, and records calls.
- **ARI (Asterisk REST Interface):** HTTP + WebSocket API that lets the IntelliCall Node.js backend originate calls, hang up, hold/resume, and receive real-time channel events (`Ring`, `Up`, `Hangup`, `Busy`).
- **SIP Extensions:** Internal virtual phone numbers (for example, `1001` for Telecaller 1 and `1002` for Telecaller 2).
- **WebRTC:** Browser technology that lets telecallers talk and listen directly inside Chrome/Edge using their microphone and speakers over **WSS (WebSocket Secure)** + **DTLS-SRTP** media encryption + **ICE/STUN/TURN**.
- **SIP Trunk:** A commercial telecom/VoIP carrier connection (e.g., Exotel, Twilio, Tata, Jio, Airtel, Telnyx) that connects Asterisk to the public mobile/landline telephone network (PSTN).

### What Is Free vs. Paid
- **Free / Open Source:** Asterisk PBX, PJSIP, ARI, WebRTC (`sip.js`), Google STUN (`stun.l.google.com:19302`), Let's Encrypt TLS certificates.
- **Paid (External):** Linux VPS hosting (if not using a local Linux machine), a domain name (for valid HTTPS/WSS certificates), and a **SIP Trunk** + DID virtual numbers + per-minute call charges from a licensed telecom carrier (requires KYC).

---

## 2. Windows 11 Development Environment Evaluation

Your project is on **Windows 11** (`C:\Users\kavin\OneDrive\Documents\IntelliCall`). Asterisk **does not run natively on Windows**. Choose one of these Linux options:

1. **WSL2 with Ubuntu (Local Experimentation):**
   - *Pros:* Free, runs on your Windows 11 PC alongside IntelliCall.
   - *Cons:* Browser WebRTC requires `https://` or `http://localhost`, and NAT/UDP RTP port forwarding between Windows and WSL2 can drop audio if not bridged carefully.
2. **Separate Local Linux Machine (Ubuntu 22.04/24.04 LTS):**
   - *Pros:* Clean LAN networking, easy RTP UDP port handling.
   - *Cons:* Requires a second PC on your network; still needs HTTPS/WSS for non-localhost browsers.
3. **Linux VPS (Recommended for Reliable Public & Multi-Branch Testing):**
   - *Pros:* Public static IP, free Let's Encrypt TLS certificates (`wss://pbx.yourdomain.com:8089/ws`), clean firewall rules, works across branches.
   - *Cons:* Small monthly VPS cost.

> **Localhost Microphone Note:** Browsers only allow microphone access (`getUserMedia`) on `https://` origins or `http://localhost` / `http://127.0.0.1`. Always open IntelliCall on `http://localhost:3000` during local testing (not a LAN IP without HTTPS).

---

## 3. Asterisk Installation (Ubuntu 22.04 / 24.04 LTS)

Run on your Linux server / WSL2 Ubuntu terminal:

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y asterisk certbot
sudo systemctl enable asterisk
```

Required Asterisk modules (verify in `/etc/asterisk/modules.conf`):
- `res_http_websocket.so`
- `res_pjsip.so`
- `res_pjsip_transport_websocket.so`
- `res_ari.so`
- `res_ari_channels.so`
- `res_rtp_asterisk.so`
- `app_stasis.so`

---

## 4. Asterisk Configuration Files

### A. `/etc/asterisk/http.conf` (ARI + WebRTC WSS)
```ini
[general]
enabled=yes
bindaddr=0.0.0.0
bindport=8088
tlsenable=yes
tlsbindaddr=0.0.0.0:8089
tlscertfile=/etc/letsencrypt/live/YOUR_ASTERISK_HOST/fullchain.pem
tlsprivatekeyfile=/etc/letsencrypt/live/YOUR_ASTERISK_HOST/privkey.pem
```

### B. `/etc/asterisk/ari.conf` (ARI Authentication)
```ini
[general]
enabled=yes
pretty=yes

[intellicall_ari]
type=user
read_only=no
password=CHANGE_THIS_ARI_PASSWORD
```
*(Restrict port `8088` on your firewall so only your Node.js backend IP can reach ARI.)*

### C. `/etc/asterisk/pjsip.conf` (WebRTC Transport + Extensions 1001 & 1002)
```ini
[transport-wss]
type=transport
protocol=wss
bind=0.0.0.0

[webrtc-endpoint](!)
type=endpoint
context=from-internal
disallow=all
allow=opus,ulaw,alaw
webrtc=yes
dtls_auto_generate_cert=yes
ice_support=yes
media_encryption=dtls
dtls_verify=fingerprint
dtls_setup=actpass
rtcp_mux=yes
use_avpf=yes
force_rport=yes
rewrite_contact=yes
rtp_symmetric=yes

[1001](webrtc-endpoint)
auth=auth1001
aors=1001

[auth1001]
type=auth
auth_type=userpass
username=1001
password=CHANGE_EXT_1001_PASSWORD

[1001]
type=aor
max_contacts=2

[1002](webrtc-endpoint)
auth=auth1002
aors=1002

[auth1002]
type=auth
auth_type=userpass
username=1002
password=CHANGE_EXT_1002_PASSWORD

[1002]
type=aor
max_contacts=2
```

### D. `/etc/asterisk/extensions.conf` (Internal + Outbound PSTN Dialplan)
```ini
[from-internal]
; Browser-to-Browser extension dialing (1000-1999)
exten => _1XXX,1,NoOp(Internal WebRTC Call to ${EXTEN})
 same => n,Dial(PJSIP/${EXTEN},30)
 same => n,Hangup()

; Outbound PSTN route (E.164 or 10-digit)
exten => _+.,1,Goto(to-pstn,${EXTEN},1)
exten => _X.,1,Goto(to-pstn,${EXTEN},1)

[to-pstn]
exten => _+.,1,NoOp(Outbound PSTN Call to ${EXTEN})
 same => n,Set(CALLERID(num)=${CALLERID_NUM})
 same => n,Dial(PJSIP/${EXTEN}@sip-trunk-endpoint,45)
 same => n,Hangup()
```

### E. Outbound SIP Trunk (`/etc/asterisk/pjsip_trunk.conf`, included in `pjsip.conf`)
```ini
[sip-trunk-endpoint]
type=endpoint
transport=transport-udp
context=from-pstn
disallow=all
allow=ulaw,alaw
outbound_auth=sip-trunk-auth
aors=sip-trunk-aor

[sip-trunk-auth]
type=auth
auth_type=userpass
username=YOUR_TRUNK_USERNAME
password=YOUR_TRUNK_PASSWORD

[sip-trunk-aor]
type=aor
contact=sip:YOUR_TRUNK_HOST:5060
```

---

## 5. Required Ports & Firewall Rules

- **TCP 8088:** Asterisk ARI HTTP (restrict to IntelliCall backend IP only).
- **TCP 8089:** Asterisk WebRTC WSS (`wss://YOUR_ASTERISK_HOST:8089/ws`, public for browsers).
- **UDP 5060:** SIP Trunk signaling (restrict to your telecom carrier IPs).
- **UDP 10000–20000:** RTP audio media (open on Asterisk firewall).

---

## 6. Backend `.env` Configuration

Update `C:\Users\kavin\OneDrive\Documents\IntelliCall\.env` (never put secrets in `frontend/.env`):

```env
TELEPHONY_PROVIDER=asterisk
ASTERISK_ARI_URL=http://YOUR_ASTERISK_IP:8088
ASTERISK_ARI_USERNAME=intellicall_ari
ASTERISK_ARI_PASSWORD=CHANGE_THIS_ARI_PASSWORD
ASTERISK_ARI_APP=intellicall-stasis
ASTERISK_WSS_URL=wss://YOUR_ASTERISK_HOST:8089/ws
ASTERISK_SIP_DOMAIN=YOUR_ASTERISK_HOST
ASTERISK_STUN_SERVER=stun:stun.l.google.com:19302
ASTERISK_WEBHOOK_SECRET=CHANGE_THIS_WEBHOOK_SECRET
```

---

## 7. Starting Backend & Frontend (Windows PowerShell)

```powershell
# Terminal 1 — Backend (from project root)
cd C:\Users\kavin\OneDrive\Documents\IntelliCall
npm run dev

# Terminal 2 — Frontend
cd C:\Users\kavin\OneDrive\Documents\IntelliCall\frontend
npm run dev
```

---

## 8. Testing Procedures

### Level 1 — MOCK Test (No Asterisk Required)
1. Set `TELEPHONY_PROVIDER=mock` in `.env`.
2. Log in as a `TELECALLER` and open **Calling Workspace**.
3. Enter a valid 10-digit or E.164 number and click **Call (Mock Mode)**.
4. Simulate `RINGING` → `ANSWERED` → `End Call`, then submit the disposition & follow-up.

### Level 2 — Browser-to-Browser WebRTC Test
1. Assign Extension `1001` to Telecaller 1 and Extension `1002` to Telecaller 2 in IntelliCall.
2. Open two browser sessions (e.g., Chrome normal + Incognito) on `http://localhost:3000`.
3. Click **Connect WebRTC SIP** on both and confirm `SIP.js: REGISTERED`.
4. From User A (`1001`), select `Ext 1002` and click **Call Extension**.
5. User B (`1002`) clicks **Answer** on the incoming call banner; verify two-way audio, Mute, Hold/Resume, and Hangup.

### Level 3 — Browser-to-Mobile PSTN Test
1. Ensure a paid SIP trunk is configured in Asterisk (`sip-trunk-endpoint`) and `TELEPHONY_PROVIDER=asterisk`.
2. Register `1001` in Calling Workspace, enter an E.164 mobile number (`+91XXXXXXXXXX`), and click **Call Destination**.
3. Answer on the mobile phone and verify two-way audio, timer, hangup, and saved call history.

---

## 9. Common Errors & Solutions

- **`Asterisk connection not configured`:** Set `ASTERISK_ARI_URL`, `ASTERISK_ARI_USERNAME`, and `ASTERISK_ARI_PASSWORD` in `.env`.
- **`SIP.js: ERROR` / WSS failed:** Ensure `ASTERISK_WSS_URL` uses valid TLS (`wss://` with trusted Let's Encrypt cert) and port `8089` is open.
- **No audio after Answer:** Open UDP `10000–20000` on Asterisk firewall and configure `ASTERISK_TURN_SERVER` if agents are behind strict symmetric NAT.
- **Restarting Asterisk safely (Linux):**
  ```bash
  sudo asterisk -rx "core restart gracefully"
  # or
  sudo systemctl restart asterisk
  ```
