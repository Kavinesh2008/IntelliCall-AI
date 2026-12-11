import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { ACCOUNT_STATUS } from '../../src/constants/accountStatus.js';
import { CALL_STATUS } from '../../src/constants/call.js';
import { ROLES } from '../../src/constants/roles.js';
import { AsteriskProvider } from '../../src/integrations/telephony/AsteriskProvider.js';
import { Branch } from '../../src/models/Branch.model.js';
import { Call } from '../../src/models/Call.model.js';
import { Customer } from '../../src/models/Customer.model.js';
import { Organization } from '../../src/models/Organization.model.js';
import { TelephonyConfig } from '../../src/models/TelephonyConfig.model.js';
import * as callService from '../../src/services/call.service.js';

const restorations = [];

const stubMethod = (obj, method, impl) => {
  const original = obj[method];
  obj[method] = impl;
  restorations.push(() => {
    obj[method] = original;
  });
};

afterEach(() => {
  while (restorations.length > 0) {
    const restore = restorations.pop();
    restore();
  }
});

describe('Unit: Telecalling Permissions, Validation & Asterisk Failure Handling', () => {
  const orgId = '65f000000000000000000010';
  const branchId = '65f000000000000000000020';

  const stubOrgBranchConfig = (activeProvider = 'MOCK') => {
    stubMethod(Organization, 'findById', async () => ({
      _id: orgId,
      status: 'ACTIVE',
      settings: { callRecordingEnabled: false },
    }));
    stubMethod(Branch, 'findById', async () => ({
      _id: branchId,
      organizationId: orgId,
      phone: '+918040001001',
      settings: { callRecordingEnabled: false },
    }));
    stubMethod(Customer, 'findOne', async () => null);
    stubMethod(TelephonyConfig, 'findOne', () => ({
      select: async () => ({ activeProvider, centralOutboundNumber: { number: '+918040001001' } }),
    }));
  };

  it('rejects inactive TELECALLER and EMPLOYEE without canMakeCalls', async () => {
    await assert.rejects(
      () =>
        callService.initiateCall({
          actor: {
            _id: '1',
            role: ROLES.TELECALLER,
            status: ACCOUNT_STATUS.INACTIVE,
            organizationId: orgId,
            branchId,
          },
          payload: { customerNumber: '+919876543210' },
        }),
      (err) => err.statusCode === 403
    );

    await assert.rejects(
      () =>
        callService.initiateCall({
          actor: {
            _id: '2',
            role: ROLES.EMPLOYEE,
            status: ACCOUNT_STATUS.ACTIVE,
            canMakeCalls: false,
            organizationId: orgId,
            branchId,
          },
          payload: { customerNumber: '+919876543210' },
        }),
      (err) => err.statusCode === 403
    );
  });

  it('rejects invalid destination phone numbers before creating a call record', async () => {
    stubOrgBranchConfig('MOCK');

    await assert.rejects(
      () =>
        callService.initiateCall({
          actor: {
            _id: '3',
            role: ROLES.TELECALLER,
            status: ACCOUNT_STATUS.ACTIVE,
            organizationId: orgId,
            branchId,
            extensionNumber: '1001',
          },
          payload: { customerNumber: '123' },
        }),
      (err) => err.statusCode === 400
    );
  });

  it('requires assigned extension when TELECALLER places a real ASTERISK call', async () => {
    stubOrgBranchConfig('ASTERISK');

    await assert.rejects(
      () =>
        callService.initiateCall({
          actor: {
            _id: '4',
            role: ROLES.TELECALLER,
            status: ACCOUNT_STATUS.ACTIVE,
            organizationId: orgId,
            branchId,
            extensionNumber: null,
          },
          payload: { customerNumber: '+919876543210' },
        }),
      (err) => err.statusCode === 400 && /extension/i.test(err.message)
    );
  });

  it('allows authorized TELECALLER and canMakeCalls=true EMPLOYEE to initiate MOCK call', async () => {
    stubOrgBranchConfig('MOCK');
    let createdDoc = null;
    stubMethod(Call, 'create', async (doc) => {
      createdDoc = {
        _id: '65f000000000000000000077',
        ...doc,
        webhookEvents: [],
        async save() {
          return this;
        },
      };
      return createdDoc;
    });
    stubMethod(Call, 'findById', () => ({
      populate: () => ({
        populate: () => ({
          populate: async () => createdDoc,
        }),
      }),
    }));

    const telecallerCall = await callService.initiateCall({
      actor: {
        _id: '5',
        role: ROLES.TELECALLER,
        status: ACCOUNT_STATUS.ACTIVE,
        organizationId: orgId,
        branchId,
        extensionNumber: '1001',
      },
      payload: { customerNumber: '9876543210' },
    });
    assert.equal(telecallerCall.isSimulated, true);
    assert.equal(telecallerCall.customerNumber, '+919876543210');

    const empCall = await callService.initiateCall({
      actor: {
        _id: '6',
        role: ROLES.EMPLOYEE,
        status: ACCOUNT_STATUS.ACTIVE,
        canMakeCalls: true,
        organizationId: orgId,
        branchId,
        extensionNumber: '1003',
      },
      payload: { customerNumber: '+919876543211' },
    });
    assert.equal(empCall.isSimulated, true);
  });

  it('returns 503 when Asterisk ARI is unconfigured and never marks failed calls as connected', async () => {
    const provider = new AsteriskProvider();
    await assert.rejects(
      () =>
        provider.initiateCall({
          callerNumber: '+918040001001',
          customerNumber: '+919876543210',
          callerExtension: '1001',
          asteriskConfig: {},
        }),
      (err) => err.statusCode === 503
    );

    const call = {
      _id: '65f000000000000000000088',
      status: CALL_STATUS.FAILED,
      webhookEvents: [],
      async save() {
        return this;
      },
    };
    const res = await callService.applyCallStatusUpdate({
      call,
      status: CALL_STATUS.CONNECTED,
      eventKey: 'late-connect',
    });
    assert.equal(res.ignoredOutOfOrder, true);
    assert.equal(call.status, CALL_STATUS.FAILED);
  });
});
