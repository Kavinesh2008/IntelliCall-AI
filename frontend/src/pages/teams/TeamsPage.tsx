import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Search, UserPlus, UsersRound } from 'lucide-react';
import { Badge, getStatusVariant } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { DataTable } from '../../components/common/DataTable';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { Input } from '../../components/common/Input';
import { Modal } from '../../components/common/Modal';
import { Pagination } from '../../components/common/Pagination';
import { Select } from '../../components/common/Select';
import { ROLES } from '../../constants/enums';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { normalizeApiError } from '../../services/api/error';
import { branchService } from '../../services/branches/branchService';
import { employeeService } from '../../services/employees/employeeService';
import { teamService } from '../../services/teams/teamService';
import type { AuthUser, Branch, PaginationMeta, Team } from '../../types/api';
import { getId } from '../../utils/format';

export const TeamsPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const canCreate = user?.role === ROLES.SUPER_ADMIN || user?.role === ROLES.BRANCH_MANAGER;
  const canManageMembers = canCreate || user?.role === ROLES.TEAM_LEADER;

  const [teams, setTeams] = useState<Team[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [employees, setEmployees] = useState<AuthUser[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formState, setFormState] = useState({ name: '', code: '', branchId: '', description: '' });

  const [selectedTeam, setSelectedTeam] = useState<Team | null>(null);
  const [teamMembers, setTeamMembers] = useState<AuthUser[]>([]);
  const [memberToAdd, setMemberToAdd] = useState('');

  const loadTeams = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [teamRes, branchRes] = await Promise.all([
        teamService.list({ page, limit: 10, ...(search ? { search } : {}) }),
        branchService.list({ limit: 50 }),
      ]);
      setTeams(teamRes.teams);
      setMeta(teamRes.meta);
      setBranches(branchRes.branches);

      if (canManageMembers) {
        const empRes = await employeeService.list({ limit: 100 });
        setEmployees(empRes.employees);
      }
    } catch (err) {
      setError(normalizeApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [page, search, canManageMembers]);

  useEffect(() => {
    void loadTeams();
  }, [loadTeams]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await teamService.create({
        name: formState.name,
        code: formState.code.toUpperCase(),
        ...(formState.branchId ? { branchId: formState.branchId } : {}),
        ...(formState.description ? { description: formState.description } : {}),
      });
      showToast({ title: 'Team created', variant: 'success' });
      setCreateOpen(false);
      await loadTeams();
    } catch (err) {
      showToast({ title: 'Failed', description: normalizeApiError(err).message, variant: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const openMembers = async (team: Team) => {
    setSelectedTeam(team);
    try {
      const res = await teamService.getMembers(team._id);
      setTeamMembers(res.members);
    } catch (err) {
      showToast({ title: 'Error', description: normalizeApiError(err).message, variant: 'error' });
    }
  };

  const handleAddMember = async () => {
    if (!selectedTeam || !memberToAdd) return;
    try {
      await teamService.addMember(selectedTeam._id, memberToAdd, true);
      showToast({ title: 'Member assigned to team', variant: 'success' });
      setMemberToAdd('');
      await openMembers(selectedTeam);
    } catch (err) {
      showToast({ title: 'Failed', description: normalizeApiError(err).message, variant: 'error' });
    }
  };

  const handleRemoveMember = async (empId: string) => {
    if (!selectedTeam) return;
    try {
      await teamService.removeMember(selectedTeam._id, empId);
      showToast({ title: 'Member removed from team', variant: 'success' });
      await openMembers(selectedTeam);
    } catch (err) {
      showToast({ title: 'Failed', description: normalizeApiError(err).message, variant: 'error' });
    }
  };

  return (
    <div className="space-y-5">
      {error && <ErrorBanner message={error} onRetry={loadTeams} />}

      <Card>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="relative min-w-[220px] flex-1 max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#A5B4C8]" />
            <input
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              placeholder="Search teams..."
              className="h-10 w-full rounded-xl border border-slate-700/60/20 neu-inset pl-9 pr-3 text-sm text-[#F8FAFC] focus:border-[#3B6FF5] focus:outline-none"
            />
          </div>
          {canCreate && (
            <Button onClick={() => setCreateOpen(true)} leftIcon={<Plus className="h-4 w-4" />}>
              Create Team
            </Button>
          )}
        </div>

        <DataTable
          data={teams}
          loading={loading}
          rowKey={(t) => t._id}
          emptyState={
            <EmptyState
              icon={<UsersRound className="h-5 w-5" />}
              title="No teams configured"
              description="Organize telecallers into branch-scoped pods with team leaders."
            />
          }
          columns={[
            {
              key: 'name',
              header: 'Team',
              render: (t) => (
                <div>
                  <p className="font-semibold text-[#F8FAFC]">{t.name}</p>
                  <p className="font-mono text-xs text-[#38BDF8]">{t.code}</p>
                </div>
              ),
            },
            {
              key: 'branch',
              header: 'Branch',
              render: (t) => (
                <span className="text-xs text-[#A5B4C8]">
                  {typeof t.branchId === 'object' && t.branchId ? t.branchId.name : 'Branch Scoped'}
                </span>
              ),
            },
            {
              key: 'leader',
              header: 'Team Leader',
              render: (t) => (
                <span className="text-xs">
                  {typeof t.teamLeaderId === 'object' && t.teamLeaderId ? t.teamLeaderId.fullName : 'Unassigned'}
                </span>
              ),
            },
            {
              key: 'strategy',
              header: 'Routing Strategy',
              render: (t) => (
                <Badge variant="neutral">{t.leadDistribution?.strategy || 'ROUND_ROBIN'}</Badge>
              ),
            },
            {
              key: 'status',
              header: 'Status',
              render: (t) => <Badge variant={getStatusVariant(t.status)}>{t.status}</Badge>,
            },
            {
              key: 'actions',
              header: 'Members',
              className: 'text-right',
              render: (t) => (
                <Button size="sm" variant="secondary" onClick={() => openMembers(t)} leftIcon={<UserPlus className="h-3.5 w-3.5" />}>
                  Manage Members
                </Button>
              ),
            },
          ]}
        />
        <Pagination meta={meta} onPageChange={setPage} />
      </Card>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Team">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Team Name"
              required
              value={formState.name}
              onChange={(e) => setFormState((s) => ({ ...s, name: e.target.value }))}
            />
            <Input
              label="Team Code"
              required
              placeholder="POD_NORTH"
              value={formState.code}
              onChange={(e) => setFormState((s) => ({ ...s, code: e.target.value.toUpperCase() }))}
            />
          </div>
          {user?.role === ROLES.SUPER_ADMIN && (
            <Select
              label="Branch"
              value={formState.branchId}
              onChange={(e) => setFormState((s) => ({ ...s, branchId: e.target.value }))}
              placeholder="Select Branch"
              options={branches.map((b) => ({ label: `${b.name} (${b.code})`, value: b._id }))}
            />
          )}
          <Input
            label="Description (Optional)"
            value={formState.description}
            onChange={(e) => setFormState((s) => ({ ...s, description: e.target.value }))}
          />
          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Create Team
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(selectedTeam)}
        onClose={() => setSelectedTeam(null)}
        title={selectedTeam ? `Members • ${selectedTeam.name}` : 'Team Members'}
      >
        <div className="space-y-4">
          {canManageMembers && (
            <div className="flex gap-2.5">
              <div className="flex-1">
                <Select
                  value={memberToAdd}
                  onChange={(e) => setMemberToAdd(e.target.value)}
                  placeholder="Select employee to assign..."
                  options={employees.map((e) => ({
                    label: `${e.fullName} (${e.role})`,
                    value: getId(e),
                  }))}
                />
              </div>
              <Button onClick={handleAddMember} disabled={!memberToAdd}>
                Assign
              </Button>
            </div>
          )}

          {teamMembers.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#A5B4C8]">No members assigned to this team yet.</p>
          ) : (
            <div className="space-y-2">
              {teamMembers.map((m) => (
                <div
                  key={getId(m)}
                  className="flex items-center justify-between rounded-xl border border-slate-700/60/20 neu-inset px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#F8FAFC]">{m.fullName}</p>
                    <p className="text-[#A5B4C8]">{m.email} • {m.role}</p>
                  </div>
                  {canManageMembers && (
                    <Button size="sm" variant="danger" onClick={() => handleRemoveMember(getId(m))}>
                      Remove
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
};
