import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import mongoose from 'mongoose';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET =
  process.env.JWT_SECRET || 'unit_test_jwt_secret_minimum_32_characters';
process.env.MONGO_URI =
  process.env.MONGO_URI || 'mongodb://localhost:27017/intelliCallDB_test';

const { Lead } = await import('../../src/models/Lead.model.js');
const {
  DISTRIBUTION_STRATEGY,
  LEAD_PRIORITY,
  LEAD_STATUS,
} = await import('../../src/constants/lead.js');
const { ROLES } = await import('../../src/constants/roles.js');
const {
  scoreCandidateForLead,
  isWithinBranchWorkingHours,
} = await import('../../src/services/leadAllocation/leadAssignment.service.js');
const leadService = await import('../../src/services/lead.service.js');
const { validate } = await import('../../src/middlewares/validate.middleware.js');
const {
  createLeadValidator,
  changeLeadStatusValidator,
} = await import('../../src/validators/lead.validator.js');

const runMiddleware = (middleware, req) =>
  new Promise((resolve) => {
    middleware(req, {}, (err) => resolve(err || null));
  });

describe('Unit: Phases 8-9 Lead Management & Intelligent Distribution', () => {
  it('applies Lead schema defaults and validates payloads strictly', async () => {
    const lead = new Lead({
      leadCode: 'ld_001',
      organizationId: new mongoose.Types.ObjectId(),
      branchId: new mongoose.Types.ObjectId(),
      customerId: new mongoose.Types.ObjectId(),
      title: 'Enterprise Plan Inquiry',
      createdBy: new mongoose.Types.ObjectId(),
    });

    assert.equal(lead.leadCode, 'LD_001');
    assert.equal(lead.status, LEAD_STATUS.NEW);
    assert.equal(lead.priority, LEAD_PRIORITY.MEDIUM);
    assert.equal(lead.toJSON().__v, undefined);

    const badStatus = {
      params: { leadId: new mongoose.Types.ObjectId().toString() },
      query: {},
      body: { status: 'INVALID_STATUS' },
    };
    assert.equal(
      (await runMiddleware(validate(changeLeadStatusValidator), badStatus))
        .statusCode,
      400
    );

    const okCreate = {
      params: {},
      query: {},
      body: {
        customerId: new mongoose.Types.ObjectId().toString(),
        title: 'SaaS Demo Request',
        requiredSkills: ['saas'],
        preferredLanguage: 'hi',
      },
    };
    assert.equal(
      await runMiddleware(validate(createLeadValidator), okCreate),
      null
    );
    assert.deepEqual(okCreate.body.requiredSkills, ['SAAS']);
    assert.equal(okCreate.body.preferredLanguage, 'HI');
  });

  it('prefers lower workload and matching skills/language in explainable scoring', () => {
    const lead = {
      requiredSkills: ['SAAS', 'FINTECH'],
      preferredLanguage: 'EN',
    };

    const overloaded = {
      _id: new mongoose.Types.ObjectId(),
      activeLeadCount: 45,
      maxLeadCapacity: 50,
      skills: ['SAAS'],
      languages: ['HI'],
    };

    const skilledLowLoad = {
      _id: new mongoose.Types.ObjectId(),
      activeLeadCount: 5,
      maxLeadCapacity: 50,
      skills: ['SAAS', 'FINTECH'],
      languages: ['EN'],
    };

    const s1 = scoreCandidateForLead({
      candidate: overloaded,
      lead,
      strategy: DISTRIBUTION_STRATEGY.SKILL_BASED,
    });
    const s2 = scoreCandidateForLead({
      candidate: skilledLowLoad,
      lead,
      strategy: DISTRIBUTION_STRATEGY.SKILL_BASED,
    });

    assert.ok(s2.score > s1.score);
    assert.equal(s2.languageMatched, true);
    assert.deepEqual(s2.matchedSkills, ['SAAS', 'FINTECH']);

    const least1 = scoreCandidateForLead({
      candidate: overloaded,
      lead,
      strategy: DISTRIBUTION_STRATEGY.LEAST_ACTIVE,
    });
    const least2 = scoreCandidateForLead({
      candidate: skilledLowLoad,
      lead,
      strategy: DISTRIBUTION_STRATEGY.LEAST_ACTIVE,
    });
    assert.ok(least2.score > least1.score);
  });

  it('evaluates branch working hours and blocks EMPLOYEE role from leads', async () => {
    const branch = {
      timezone: 'UTC',
      workingDays: ['MON', 'TUE', 'WED', 'THU', 'FRI'],
      workingHours: { start: '09:00', end: '18:00' },
    };
    const mondayNoon = new Date('2026-12-07T12:00:00Z');
    const sundayNoon = new Date('2026-12-06T12:00:00Z');

    assert.equal(isWithinBranchWorkingHours(branch, mondayNoon), true);
    assert.equal(isWithinBranchWorkingHours(branch, sundayNoon), false);

    await assert.rejects(
      () =>
        leadService.listLeads({
          actor: {
            _id: new mongoose.Types.ObjectId(),
            role: ROLES.EMPLOYEE,
            organizationId: new mongoose.Types.ObjectId(),
          },
          query: {},
        }),
      (err) => err.statusCode === 403
    );
  });
});
