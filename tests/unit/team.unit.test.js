import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import mongoose from 'mongoose';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET =
  process.env.JWT_SECRET || 'unit_test_jwt_secret_minimum_32_characters';
process.env.MONGO_URI =
  process.env.MONGO_URI || 'mongodb://localhost:27017/intelliCallDB_test';

const { Team } = await import('../../src/models/Team.model.js');
const {
  TEAM_DISTRIBUTION_STRATEGIES,
  TEAM_STATUS,
} = await import('../../src/constants/team.js');
const { ROLES } = await import('../../src/constants/roles.js');
const teamService = await import('../../src/services/team.service.js');
const { validate } = await import('../../src/middlewares/validate.middleware.js');
const {
  createTeamValidator,
  addTeamMemberValidator,
  assignTeamLeaderValidator,
} = await import('../../src/validators/team.validator.js');

const runMiddleware = (middleware, req) =>
  new Promise((resolve) => {
    middleware(req, {}, (err) => resolve(err || null));
  });

describe('Unit: Phase 6 Team Management', () => {
  it('applies schema defaults, uppercases code, and strips __v on Team model', () => {
    const team = new Team({
      organizationId: new mongoose.Types.ObjectId(),
      branchId: new mongoose.Types.ObjectId(),
      name: 'Enterprise Inbound',
      code: 'ent_inb',
      createdBy: new mongoose.Types.ObjectId(),
    });

    assert.equal(team.code, 'ENT_INB');
    assert.equal(team.status, TEAM_STATUS.ACTIVE);
    assert.equal(team.capacity.maxMembers, 20);
    assert.equal(
      team.leadDistribution.strategy,
      TEAM_DISTRIBUTION_STRATEGIES.LEAST_ACTIVE
    );
    assert.equal(team.toJSON().__v, undefined);
  });

  it('validates team payloads strictly via Zod', async () => {
    const okCreate = {
      body: {
        branchId: new mongoose.Types.ObjectId().toString(),
        name: 'Alpha Sales',
        code: 'alpha_1',
        capacity: { maxMembers: 15 },
      },
      params: {},
      query: {},
    };
    assert.equal(
      await runMiddleware(validate(createTeamValidator), okCreate),
      null
    );
    assert.equal(okCreate.body.code, 'ALPHA_1');

    const badMember = {
      params: { teamId: new mongoose.Types.ObjectId().toString() },
      query: {},
      body: { employeeId: 'not-an-objectid' },
    };
    assert.equal(
      (await runMiddleware(validate(addTeamMemberValidator), badMember))
        .statusCode,
      400
    );

    const badLeader = {
      params: { teamId: new mongoose.Types.ObjectId().toString() },
      query: {},
      body: { teamLeaderId: 'bad-id' },
    };
    assert.equal(
      (await runMiddleware(validate(assignTeamLeaderValidator), badLeader))
        .statusCode,
      400
    );
  });

  it('enforces role and branch guards in teamService', async () => {
    const orgId = new mongoose.Types.ObjectId();
    const branchA = new mongoose.Types.ObjectId();
    const branchB = new mongoose.Types.ObjectId();

    await assert.rejects(
      () =>
        teamService.createTeam({
          actor: {
            _id: new mongoose.Types.ObjectId(),
            role: ROLES.TELECALLER,
            organizationId: orgId,
            branchId: branchA,
          },
          payload: { name: 'Blocked', code: 'BLK', branchId: branchA.toString() },
        }),
      (err) => err.statusCode === 403
    );

    await assert.rejects(
      () =>
        teamService.createTeam({
          actor: {
            _id: new mongoose.Types.ObjectId(),
            role: ROLES.BRANCH_MANAGER,
            organizationId: orgId,
            branchId: branchA,
          },
          payload: { name: 'Wrong Branch', code: 'WB', branchId: branchB.toString() },
        }),
      (err) => err.statusCode === 403
    );
  });
});
