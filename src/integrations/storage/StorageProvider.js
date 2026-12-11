import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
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

  getLocalRootDir() {
    return path.resolve(process.cwd(), env.storage.localPath || 'uploads/recordings');
  }

  async saveLocalRecording({ organizationId, callId, filename, buffer }) {
    const safeOrg = String(organizationId).replace(/[^a-zA-Z0-9_-]/g, '');
    const safeCall = String(callId).replace(/[^a-zA-Z0-9_-]/g, '');
    const safeName = path.basename(filename || `call-${safeCall}.webm`).replace(/[^a-zA-Z0-9._-]/g, '_');
    const relPath = path.join(safeOrg, safeCall, safeName);
    const rootDir = this.getLocalRootDir();
    const absPath = path.resolve(rootDir, relPath);
    if (!absPath.startsWith(rootDir)) {
      throw new Error('Invalid local recording path');
    }
    await fs.mkdir(path.dirname(absPath), { recursive: true });
    await fs.writeFile(absPath, buffer);
    return `local-dev://${relPath.replace(/\\/g, '/')}`;
  }

  resolveLocalFilePath(storageRef) {
    if (!storageRef || !storageRef.startsWith('local-dev://')) {
      return null;
    }
    const rel = storageRef.slice('local-dev://'.length);
    const rootDir = this.getLocalRootDir();
    const absPath = path.resolve(rootDir, rel);
    if (!absPath.startsWith(rootDir)) {
      return null;
    }
    return absPath;
  }
}

export const storageProvider = new LocalReferenceStorageProvider();
