import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import * as XLSX from 'xlsx';
import {
  CALL_CATEGORY,
  CALL_OUTCOME_LIST,
  CALL_STATUS,
  FOLLOWUP_TRIGGER_OUTCOMES,
  TELEPHONY_PROVIDERS,
} from '../../src/constants/call.js';
import { LEAD_STATUS, LEAD_STATUS_TRANSITIONS } from '../../src/constants/lead.js';
import { ROLES, ROLE_LIST } from '../../src/constants/roles.js';
import { AsteriskProvider } from '../../src/integrations/telephony/AsteriskProvider.js';
import { getTelephonyProvider } from '../../src/integrations/telephony/TelephonyFactory.js';
import * as authService from '../../src/services/auth.service.js';
import * as callService from '../../src/services/call.service.js';
import { parseSpreadsheetBuffer, pickRowField } from '../../src/utils/spreadsheet.js';
import { initiateCallValidator } from '../../src/validators/call.validator.js';
import {
  updateCentralNumbersValidator,
  updateTelephonyConfigValidator,
} from '../../src/validators/telephonyAdmin.validator.js';

describe('Unit: MY CONNECT 6-Role RBAC, Asterisk Provider & Spreadsheet Engine', () => {
  it('defines all six enterprise roles including BRANCH_ADMIN', () => {
    assert.equal(ROLE_LIST.length, 6);
    assert.equal(ROLES.BRANCH_ADMIN, 'BRANCH_ADMIN');
    assert.ok(ROLE_LIST.includes(ROLES.SUPER_ADMIN));
    assert.ok(ROLE_LIST.includes(ROLES.BRANCH_MANAGER));
    assert.ok(ROLE_LIST.includes(ROLES.TEAM_LEADER));
    assert.ok(ROLE_LIST.includes(ROLES.EMPLOYEE));
    assert.ok(ROLE_LIST.includes(ROLES.TELECALLER));
  });

  it('includes QUALIFIED lead status and valid state transitions', () => {
    assert.equal(LEAD_STATUS.QUALIFIED, 'QUALIFIED');
    assert.ok(LEAD_STATUS_TRANSITIONS[LEAD_STATUS.INTERESTED].includes(LEAD_STATUS.QUALIFIED));
    assert.ok(LEAD_STATUS_TRANSITIONS[LEAD_STATUS.QUALIFIED].includes(LEAD_STATUS.CONVERTED));
    assert.ok(!LEAD_STATUS_TRANSITIONS[LEAD_STATUS.CONVERTED].includes(LEAD_STATUS.NEW));
  });

  it('supports extended MY CONNECT call outcomes, categories, and Asterisk provider registration', () => {
    assert.equal(CALL_CATEGORY.INTERNAL_WEBRTC, 'INTERNAL_WEBRTC');
    assert.ok(CALL_OUTCOME_LIST.includes('ANSWERED'));
    assert.ok(CALL_OUTCOME_LIST.includes('NOT_ANSWERED'));
    assert.ok(CALL_OUTCOME_LIST.includes('SWITCHED_OFF'));
    assert.ok(CALL_OUTCOME_LIST.includes('INVALID_NUMBER'));
    assert.ok(CALL_OUTCOME_LIST.includes('FOLLOW_UP_REQUIRED'));
    assert.ok(FOLLOWUP_TRIGGER_OUTCOMES.includes('FOLLOW_UP_REQUIRED'));

    const asterisk = getTelephonyProvider(TELEPHONY_PROVIDERS.ASTERISK);
    assert.ok(asterisk instanceof AsteriskProvider);
    assert.equal(asterisk.isSimulated, false);

    const plivo = getTelephonyProvider(TELEPHONY_PROVIDERS.PLIVO);
    assert.equal(plivo.name, TELEPHONY_PROVIDERS.PLIVO);
    assert.equal(plivo.isSimulated, false);
    assert.equal(plivo.isConfigured(), false);
  });

  it('AsteriskProvider refuses fake connectivity when ARI credentials missing & maps ARI events cleanly', async () => {
    const provider = new AsteriskProvider();
    const probe = await provider.testAriConnection({ ariBaseUrl: '', ariUsername: '', ariPassword: '' });
    assert.equal(probe.connected, false);
    assert.equal(probe.status, 'NOT_CONFIGURED');

    const parsed = provider.processCallStatus({
      channelId: 'ast-chan-99',
      state: 'Up',
      durationSeconds: 45,
      recordingPath: '/var/spool/asterisk/monitor/99.wav',
    });
    assert.equal(parsed.provider, TELEPHONY_PROVIDERS.ASTERISK);
    assert.equal(parsed.status, CALL_STATUS.ANSWERED);
    assert.equal(parsed.recordingSid, 'ast-chan-99_ASTREC');
  });

  it('strictly validates 2 central virtual numbers and rejects arbitrary third lines', () => {
    const valid = updateCentralNumbersValidator.body.safeParse({
      centralInboundNumber: { number: '+918040009001', isActive: true, routingMode: 'QUEUE' },
      centralOutboundNumber: { number: '+918040009002', isActive: true },
    });
    assert.equal(valid.success, true);

    const extraField = updateCentralNumbersValidator.body.safeParse({
      centralInboundNumber: { number: '+918040009001' },
      extraNumber: '+918040009099',
    });
    assert.equal(extraField.success, false);

    const cfgValid = updateTelephonyConfigValidator.body.safeParse({
      activeProvider: 'ASTERISK',
      asterisk: { wssUrl: 'wss://pbx.example.com:8089/ws', sipDomain: 'pbx.example.com' },
    });
    assert.equal(cfgValid.success, true);
  });

  it('parses both Excel (.xlsx) and CSV buffers with normalized headers', () => {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet([
      {
        'Lead Title': 'Hospital ERP Rollout',
        'Customer Name': 'Dr. Meera',
        'Primary Phone': '+919845099887',
        Priority: 'HIGH',
      },
    ]);
    XLSX.utils.book_append_sheet(wb, ws, 'Leads');
    const xlsxBuffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    const rows = parseSpreadsheetBuffer({ buffer: xlsxBuffer, originalName: 'leads.xlsx' });
    assert.equal(rows.length, 1);
    assert.equal(pickRowField(rows[0], 'title', 'leadTitle', 'Lead Title'), 'Hospital ERP Rollout');
    assert.equal(pickRowField(rows[0], 'phone', 'primaryPhone', 'Primary Phone'), '+919845099887');
  });

  it('blocks public registration (403) and blocks SUPER_ADMIN from initiating calls (403)', async () => {
    await assert.rejects(
      () =>
        authService.registerUser({
          fullName: 'Public User',
          email: 'public@example.com',
          password: 'Password@123',
        }),
      (err) => err?.statusCode === 403
    );

    const superAdminActor = { _id: '000000000000000000000001', role: ROLES.SUPER_ADMIN, organizationId: '000000000000000000000002' };

    await assert.rejects(
      () => callService.initiateCall({ customerNumber: '+919876543210' }, superAdminActor),
      (err) => err?.statusCode === 403
    );

    await assert.rejects(
      () =>
        callService.initiateInternalCall({
          actor: superAdminActor,
          payload: { targetExtension: '1002' },
        }),
      (err) => err?.statusCode === 403
    );

    for (const blockedRole of [ROLES.BRANCH_ADMIN, ROLES.BRANCH_MANAGER, ROLES.TEAM_LEADER]) {
      await assert.rejects(
        () =>
          callService.initiateCall({
            actor: { _id: '000000000000000000000004', role: blockedRole, organizationId: '000000000000000000000002' },
            payload: { customerNumber: '+919876543210' },
          }),
        (err) => err?.statusCode === 403
      );
    }

    await assert.rejects(
      () =>
        callService.initiateCall({
          actor: { _id: '000000000000000000000005', role: ROLES.EMPLOYEE, canMakeCalls: false, organizationId: '000000000000000000000002' },
          payload: { customerNumber: '+919876543210' },
        }),
      (err) => err?.statusCode === 403
    );
  });

  it('allows manual phone dialing without leadId and rejects empty call payload', () => {
    const manualValid = initiateCallValidator.body.safeParse({ customerNumber: '+919876543210' });
    assert.equal(manualValid.success, true);

    const emptyInvalid = initiateCallValidator.body.safeParse({});
    assert.equal(emptyInvalid.success, false);
  });
});
