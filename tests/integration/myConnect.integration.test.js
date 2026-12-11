import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import mongoose from 'mongoose';
import { WebSocket } from 'ws';
import * as XLSX from 'xlsx';

process.env.NODE_ENV = 'test';
process.env.DB_NAME = 'intelliCallDB_test';

const { validateEnv } = await import('../../src/config/env.js');
const {
  connectTestDB,
  assertActiveTestDatabase,
  disconnectTestDB,
} = await import('../helpers/testDbGuard.js');
const { default: app } = await import('../../src/app.js');
const { ROLES } = await import('../../src/constants/roles.js');
const { Organization } = await import('../../src/models/Organization.model.js');
const { User } = await import('../../src/models/User.model.js');
const { initWebSocketServer, closeWebSocketServer } = await import('../../src/realtime/socketServer.js');

let server;
let baseUrl;
let wsBaseUrl;

const jsonReq = async (path, { method = 'GET', token, body } = {}) => {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  let parsed = null;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = text;
  }
  return { status: res.status, headers: res.headers, body: parsed };
};

const rawUpload = async (path, { token, filename, buffer, mimeType }) => {
  const form = new FormData();
  form.append('file', new Blob([buffer], { type: mimeType }), filename);
  const res = await fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  return { status: res.status, body: await res.json() };
};

const binReq = async (path, { token }) => {
  const res = await fetch(`${baseUrl}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const arr = Buffer.from(await res.arrayBuffer());
  return { status: res.status, headers: res.headers, buffer: arr };
};

describe('Integration: MY CONNECT Hackathon Requirements (Asterisk, WebRTC, BRANCH_ADMIN, Excel/PDF)', () => {
  before(async () => {
    validateEnv();
    await connectTestDB();
    assertActiveTestDatabase();
    const collections = await mongoose.connection.db.collections();
    for (const c of collections) {
      await c.deleteMany({});
    }
    server = http.createServer(app);
    initWebSocketServer(server);
    await new Promise((resolve) => {
      server.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}/api/v1`;
        wsBaseUrl = `ws://127.0.0.1:${port}/ws`;
        resolve();
      });
    });
  });

  after(async () => {
    await closeWebSocketServer();
    if (server) await new Promise((resolve) => server.close(resolve));
    await disconnectTestDB();
  });

  it('enforces Central 2-Number Asterisk Config, BRANCH_ADMIN scoping, unique WebRTC extensions, internal WebSocket calling, Excel import/preview, and Excel/PDF exports', async () => {
    // 1. Bootstrap Super Admin + Org + 2 Branches
    const bootRes = await jsonReq('/auth/bootstrap-super-admin', {
      method: 'POST',
      body: {
        fullName: 'MyConnect Super Admin',
        email: 'super@myconnect.test',
        password: 'Password@123',
        bootstrapKey: process.env.BOOTSTRAP_ADMIN_KEY,
      },
    });
    assert.equal(bootRes.status, 201);
    const superToken = bootRes.body.data.accessToken;
    const superAdminId = bootRes.body.data.user.id;

    const org = await Organization.create({
      name: 'MyConnect Telecom Org',
      code: 'MCTO',
      contactEmail: 'ops@myconnect.test',
      contactPhone: '+918040000001',
      createdBy: superAdminId,
    });
    await User.findByIdAndUpdate(superAdminId, { organizationId: org._id });

    const br1Res = await jsonReq('/branches', {
      method: 'POST',
      token: superToken,
      body: { name: 'Mumbai Branch', code: 'MUM', phone: '+912240001111' },
    });
    assert.equal(br1Res.status, 201);
    const br1Id = br1Res.body.data.branch._id;

    const br2Res = await jsonReq('/branches', {
      method: 'POST',
      token: superToken,
      body: { name: 'Delhi Branch', code: 'DEL', phone: '+911140002222' },
    });
    assert.equal(br2Res.status, 201);
    const br2Id = br2Res.body.data.branch._id;

    // 2. Create BRANCH_ADMIN for Mumbai, TELECALLER in Mumbai, EMPLOYEE in Mumbai
    const baCreate = await jsonReq('/employees', {
      method: 'POST',
      token: superToken,
      body: {
        fullName: 'Mumbai Branch Admin',
        email: 'ba.mum@myconnect.test',
        password: 'Password@123',
        role: ROLES.BRANCH_ADMIN,
        branchId: br1Id,
      },
    });
    assert.equal(baCreate.status, 201);
    const baId = baCreate.body.data.employee._id || baCreate.body.data.employee.id;

    const assignBa = await jsonReq(`/branches/${br1Id}/admin`, {
      method: 'PATCH',
      token: superToken,
      body: { adminId: baId },
    });
    assert.equal(assignBa.status, 200);

    const baLogin = await jsonReq('/auth/login', {
      method: 'POST',
      body: { email: 'ba.mum@myconnect.test', password: 'Password@123' },
    });
    assert.equal(baLogin.status, 200);
    const baToken = baLogin.body.data.accessToken;

    const empMumCreate = await jsonReq('/employees', {
      method: 'POST',
      token: baToken,
      body: {
        fullName: 'Agent One',
        email: 'agent1@myconnect.test',
        password: 'Password@123',
        role: ROLES.TELECALLER,
        branchId: br1Id,
      },
    });
    assert.equal(empMumCreate.status, 201);
    const agent1Id = empMumCreate.body.data.employee._id || empMumCreate.body.data.employee.id;

    const empMum2Create = await jsonReq('/employees', {
      method: 'POST',
      token: baToken,
      body: {
        fullName: 'Agent Two',
        email: 'agent2@myconnect.test',
        password: 'Password@123',
        role: ROLES.EMPLOYEE,
        branchId: br1Id,
      },
    });
    assert.equal(empMum2Create.status, 201);
    const agent2Id = empMum2Create.body.data.employee._id || empMum2Create.body.data.employee.id;

    const crossBranchEmp = await jsonReq('/employees', {
      method: 'POST',
      token: baToken,
      body: {
        fullName: 'Cross Branch',
        email: 'del@myconnect.test',
        password: 'Password@123',
        role: ROLES.TELECALLER,
        branchId: br2Id,
      },
    });
    assert.equal(crossBranchEmp.status, 403);

    // 3. Super Admin configures Central Telephony + Strictly TWO Central Virtual Numbers
    const cfgSave = await jsonReq('/telephony/config', {
      method: 'PUT',
      token: superToken,
      body: {
        activeProvider: 'ASTERISK',
        asterisk: {
          ariBaseUrl: 'http://127.0.0.1:65432',
          ariUsername: 'ari_user',
          ariPassword: 'SecretAriPassword123',
          wssUrl: 'wss://pbx.myconnect.test:8089/ws',
          sipDomain: 'pbx.myconnect.test',
        },
      },
    });
    assert.equal(cfgSave.status, 200);
    assert.equal(cfgSave.body.data.config.asterisk.ariPassword, undefined);
    assert.equal(cfgSave.body.data.config.asterisk.hasAriPassword, true);

    const centralNumSave = await jsonReq('/telephony/central-numbers', {
      method: 'PATCH',
      token: superToken,
      body: {
        centralInboundNumber: {
          number: '+918040009001',
          isActive: true,
          routingMode: 'QUEUE',
          defaultBranchId: br1Id,
        },
        centralOutboundNumber: {
          number: '+918040009002',
          isActive: true,
        },
      },
    });
    assert.equal(centralNumSave.status, 200);

    // BRANCH_ADMIN forbidden from modifying central PBX config or central numbers
    assert.equal(
      (await jsonReq('/telephony/central-numbers', {
        method: 'PATCH',
        token: baToken,
        body: { centralInboundNumber: { number: '+918040009999' } },
      })).status,
      403
    );

    // Real ARI probe fails cleanly when server unreachable (no fake connected status)
    const testAri = await jsonReq('/telephony/test-connection', {
      method: 'POST',
      token: superToken,
    });
    assert.equal(testAri.status, 200);
    assert.equal(testAri.body.data.connected, false);
    assert.equal(testAri.body.data.status, 'UNREACHABLE');

    // 4. Extension auto-generation & uniqueness check
    const ext1 = await jsonReq('/telephony/extensions/assign', {
      method: 'POST',
      token: baToken,
      body: { employeeId: agent1Id },
    });
    assert.equal(ext1.status, 201);
    assert.equal(ext1.body.data.extension.extensionNumber, '1001');
    assert.equal(ext1.body.data.extension.sipSecret, undefined);

    const ext2 = await jsonReq('/telephony/extensions/assign', {
      method: 'POST',
      token: baToken,
      body: { employeeId: agent2Id },
    });
    assert.equal(ext2.status, 201);
    assert.equal(ext2.body.data.extension.extensionNumber, '1002');

    // Duplicate active extension blocked (409)
    const dupExt = await jsonReq('/telephony/extensions/assign', {
      method: 'POST',
      token: superToken,
      body: { employeeId: baId, extensionNumber: '1001' },
    });
    assert.equal(dupExt.status, 409);

    const agent1Login = await jsonReq('/auth/login', {
      method: 'POST',
      body: { email: 'agent1@myconnect.test', password: 'Password@123' },
    });
    const agent2Login = await jsonReq('/auth/login', {
      method: 'POST',
      body: { email: 'agent2@myconnect.test', password: 'Password@123' },
    });
    const agent1Token = agent1Login.body.data.accessToken;
    const agent2Token = agent2Login.body.data.accessToken;

    const myExtRes = await jsonReq('/telephony/my-extension', { token: agent1Token });
    assert.equal(myExtRes.status, 200);
    assert.equal(myExtRes.body.data.assigned, true);
    assert.equal(myExtRes.body.data.extension.extensionNumber, '1001');
    assert.ok(myExtRes.body.data.extension.sipSecret);

    // 5. Real-time WebSocket /ws receives live incoming internal WebRTC call event
    const receivedWsEvents = [];
    const wsClient = new WebSocket(`${wsBaseUrl}?token=${encodeURIComponent(agent2Token)}`);
    await new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error('WebSocket connection timeout')), 5000);
      wsClient.on('error', (err) => {
        clearTimeout(t);
        reject(err);
      });
      wsClient.on('close', (code) => {
        if (code !== 1000) {
          clearTimeout(t);
          reject(new Error(`WebSocket closed before ws:connected (code ${code})`));
        }
      });
      wsClient.on('message', (raw) => {
        const evt = JSON.parse(raw.toString('utf8'));
        receivedWsEvents.push(evt);
        if (evt.event === 'ws:connected') {
          clearTimeout(t);
          resolve();
        }
      });
    });

    const intCallRes = await jsonReq('/calls/internal', {
      method: 'POST',
      token: agent1Token,
      body: { targetExtension: '1002', notes: 'Internal consult' },
    });
    assert.equal(intCallRes.status, 201);
    assert.equal(intCallRes.body.data.call.callCategory, 'INTERNAL_WEBRTC');
    assert.equal(intCallRes.body.data.call.calleeExtension, '1002');

    await new Promise((r) => setTimeout(r, 250));
    wsClient.terminate();
    assert.ok(receivedWsEvents.some((e) => e.event === 'call:incoming'));

    // 6. Excel (.xlsx) Lead Import Preview + Actual Import
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet([
      {
        'Lead Title': 'Excel Corp Deal',
        'Customer Name': 'Ravi Verma',
        'Primary Phone': '+919900112233',
        Priority: 'HIGH',
      },
    ]);
    XLSX.utils.book_append_sheet(wb, ws, 'Leads');
    const xlsxBuf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    const previewRes = await rawUpload('/leads/import/preview', {
      token: baToken,
      filename: 'leads.xlsx',
      buffer: xlsxBuf,
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    assert.equal(previewRes.status, 200);
    assert.equal(previewRes.body.data.validRowsCount, 1);

    const importRes = await rawUpload('/leads/import', {
      token: baToken,
      filename: 'leads.xlsx',
      buffer: xlsxBuf,
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    assert.equal(importRes.status, 200);
    assert.equal(importRes.body.data.importedCount, 1);

    // 7. Excel (.xlsx) & PDF (.pdf) Report Exports (allowed for BRANCH_ADMIN, forbidden for TELECALLER)
    assert.equal((await jsonReq('/reports/overview', { token: agent1Token })).status, 403);

    const xlsxExport = await binReq('/reports/export/excel?reportType=employees', { token: baToken });
    assert.equal(xlsxExport.status, 200);
    assert.match(xlsxExport.headers.get('content-type'), /spreadsheetml/);
    assert.ok(xlsxExport.buffer.length > 100);

    const pdfExport = await binReq('/reports/export/pdf?reportType=employees', { token: baToken });
    assert.equal(pdfExport.status, 200);
    assert.match(pdfExport.headers.get('content-type'), /application\/pdf/);
    assert.equal(pdfExport.buffer.subarray(0, 4).toString('utf8'), '%PDF');
  });
});
