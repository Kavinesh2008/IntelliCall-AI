import crypto from 'node:crypto';
import { env } from '../../config/env.js';

/**
 * Abstract recording storage interface.
 * Never exposes permanent public recording URLs or stores audio binaries in MongoDB.
 */
export class StorageProvider {
  buildRecordingReference({ organizationId, callId, providerRecordingSid, sourceRef }) {
    throw new Error('buildRecordingReference() must be implemented by storage provider');
  }

  generateShortLivedAccessToken({ recordingId, actorId, ttlSeconds = 300 }) {
    throw new Error('generateShortLivedAccessToken() must be implemented by storage provider');
  }

  verifyShortLivedAccessToken(token) {
    throw new Error('verifyShortLivedAccessToken() must be implemented by storage provider');
  }
}

export class LocalReferenceStorageProvider extends StorageProvider {
  constructor() {
    super();
    this.signingSecret = env.storage.secretKey || env.jwtSecret;
  }

  buildRecordingReference({ organizationId, callId, providerRecordingSid, sourceRef }) {
    return `ref://${env.storage.provider}/${organizationId}/${callId}/${providerRecordingSid || 'pending'}`;
  }

  generateShortLivedAccessToken({ recordingId, actorId, ttlSeconds = 300 }) {
    const expiresAt = Math.floor(Date.now() / 1000) + ttlSeconds;
    const payload = `${recordingId}.${actorId}.${expiresAt}`;
    const signature = crypto
      .createHmac('sha256', this.signingSecret || 'dev-fallback')
      .update(payload)
      .digest('hex');

    return {
      token: Buffer.from(`${payload}.${signature}`).toString('base64url'),
      expiresAt: new Date(expiresAt * 1000).toISOString(),
    };
  }

  verifyShortLivedAccessToken(token) {
    try {
      const decoded = Buffer.from(token, 'base64url').toString('utf8');
      const [recordingId, actorId, expiresAtStr, sig] = decoded.split('.');
      if (!recordingId || !actorId || !expiresAtStr || !sig) {
        return null;
      }
      const expiresAt = Number(expiresAtStr);
      if (!Number.isFinite(expiresAt) || expiresAt < Math.floor(Date.now() / 1000)) {
        return null;
      }
      const expected = crypto
        .createHmac('sha256', this.signingSecret || 'dev-fallback')
        .update(`${recordingId}.${actorId}.${expiresAtStr}`)
        .digest('hex');
      const left = Buffer.from(sig, 'utf8');
      const right = Buffer.from(expected, 'utf8');
      if (left.length !== right.length || !crypto.timingSafeEqual(left, right)) {
        return null;
      }
      return { recordingId, actorId, expiresAt };
    } catch {
      return null;
    }
  }
}

export const storageProvider = new LocalReferenceStorageProvider();
