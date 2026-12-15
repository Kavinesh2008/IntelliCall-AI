import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, UserCheck } from 'lucide-react';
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
import { ACCOUNT_STATUS, ROLES } from '../../constants/enums';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { normalizeApiError } from '../../services/api/error';
import { branchService } from '../../services/branches/branchService';
import { employeeService } from '../../services/employees/employeeService';
import type { AuthUser, Branch, PaginationMeta } from '../../types/api';
import { formatDateTime, formatRoleDisplayName, getId } from '../../utils/format';

export const EmployeesPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const canCreate = [
    ROLES.BRANCH_ADMIN,
    ROLES.TEAM_LEADER,
  ].includes(user?.role as typeof ROLES.BRANCH_ADMIN);
  const canManageExtensions =
    user?.role === ROLES.BRANCH_ADMIN || user?.role === ROLES.TEAM_LEADER;

  const [employees, setEmployees] = useState<AuthUser[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [branchFilter, setBranchFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [extTarget, setExtTarget] = useState<AuthUser | null>(null);
  const [extInput, setExtInput] = useState('');
  const [pwTarget, setPwTarget] = useState<AuthUser | null>(null);
  const [pwInput, setPwInput] = useState('');
  const [invitedResult, setInvitedResult] = useState<AuthUser | null>(null);
  const [formState, setFormState] = useState({
    fullName: '',
    email: '',
    phone: '',
    role: user?.role === ROLES.BRANCH_ADMIN ? (ROLES.TEAM_LEADER as string) : (ROLES.TELECALLER as string),
    branchId: '',
    designation: '',
    maxLeadCapacity: 50,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [empRes, branchRes] = await Promise.all([
        employeeService.list({
          page,
          limit: 10,
          ...(search ? { search } : {}),
          ...(roleFilter ? { role: roleFilter } : {}),
          ...(branchFilter ? { branchId: branchFilter } : {}),
          ...(statusFilter ? { status: statusFilter } : {}),
        }),
        branchService.list({ limit: 50 }),
      ]);
      setEmployees(empRes.employees);
      setMeta(empRes.meta);
      setBranches(branchRes.branches);
    } catch (err) {
      setError(normalizeApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [page, search, roleFilter, branchFilter, statusFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const created = await employeeService.create({
        fullName: formState.fullName.trim(),
        email: formState.email.trim().toLowerCase(),
        role: formState.role,
        maxLeadCapacity: Number(formState.maxLeadCapacity || 50),
        ...(formState.phone.trim() ? { phone: formState.phone.trim() } : {}),
        ...(formState.branchId || user?.branchId
          ? { branchId: formState.branchId || user?.branchId }
          : {}),
        ...(user?.role === ROLES.TEAM_LEADER && user.teamId ? { teamId: user.teamId } : {}),
        ...(formState.designation.trim() ? { designation: formState.designation.trim() } : {}),
      });
      setInvitedResult(created);
      showToast({
        title: 'Account Invitation Created',
        description: `${created.fullName} invited as ${formatRoleDisplayName(created.role)}`,
        variant: 'success',
      });
      await loadData();
    } catch (err) {
      showToast({ title: 'Creation failed', description: normalizeApiError(err).message, variant: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendInvitation = async (emp: AuthUser) => {
    try {
      const res = await employeeService.resendInvitation(getId(emp));
      setInvitedResult({ ...res.user, invitationDelivery: res.invitationDelivery });
      setModalOpen(true);
      showToast({
        title: res.invitationDelivery?.sent ? 'Invitation resent' : 'Invitation link refreshed',
        description: res.invitationDelivery?.sent
          ? `Invitation sent to ${emp.email}`
          : res.invitationDelivery?.reason || 'Email provider not configured',
        variant: res.invitationDelivery?.sent ? 'success' : 'info',
      });
      await loadData();
    } catch (err) {
      showToast({ title: 'Resend failed', description: normalizeApiError(err).message, variant: 'error' });
    }
  };

  const handleToggleStatus = async (emp: AuthUser) => {
    const id = getId(emp);
    const next = emp.status === ACCOUNT_STATUS.ACTIVE ? ACCOUNT_STATUS.INACTIVE : ACCOUNT_STATUS.ACTIVE;
    try {
      await employeeService.updateStatus(id, next);
      showToast({ title: `Account marked ${next}`, variant: 'success' });
      await loadData();
    } catch (err) {
      showToast({ title: 'Update failed', description: normalizeApiError(err).message, variant: 'error' });
    }
  };

  const handleAssignExtSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!extTarget) return;
    setSubmitting(true);
    try {
      const { callService } = await import('../../services/calls/callService');
      await callService.assignExtension({
        employeeId: getId(extTarget),
        ...(extInput.trim() ? { extensionNumber: extInput.trim() } : {}),
        replaceExisting: Boolean(extTarget.extensionNumber),
      });
      showToast({ title: 'Extension assigned', variant: 'success' });
      setExtTarget(null);
      setExtInput('');
      await loadData();
    } catch (err) {
      showToast({ title: 'Extension assignment failed', description: normalizeApiError(err).message, variant: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPwSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pwTarget) return;
    setSubmitting(true);
    try {
      await employeeService.resetPassword(getId(pwTarget), pwInput);
      showToast({ title: 'Employee password updated', variant: 'success' });
      setPwTarget(null);
      setPwInput('');
    } catch (err) {
      showToast({ title: 'Password reset failed', description: normalizeApiError(err).message, variant: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const creatableRoles =
    user?.role === ROLES.BRANCH_ADMIN
      ? [ROLES.TEAM_LEADER]
      : user?.role === ROLES.TEAM_LEADER
      ? [ROLES.TELECALLER, ROLES.EMPLOYEE]
      : [];

  return (
    <div className="space-y-5">
      {error && <ErrorBanner message={error} onRetry={loadData} />}

      <Card>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            <div className="relative min-w-[220px] flex-1 max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#334155]" />
              <input
                value={search}
                onChange={(e) => {
                  setPage(1);
                  setSearch(e.target.value);
                }}
                placeholder="Search name, email, or employee code..."
                className="h-10 w-full rounded-xl border border-white/60/20 neu-inset pl-9 pr-3 text-sm text-[#0F172A] focus:border-[#3B6FF5] focus:outline-none"
              />
            </div>
            <div className="w-40">
              <Select
                value={roleFilter}
                onChange={(e) => {
                  setPage(1);
                  setRoleFilter(e.target.value);
                }}
                placeholder="All Roles"
                options={Object.values(ROLES).map((r) => ({ label: r.replace('_', ' '), value: r }))}
              />
            </div>
            <div className="w-36">
              <Select
                value={statusFilter}
                onChange={(e) => {
                  setPage(1);
                  setStatusFilter(e.target.value);
                }}
                placeholder="All Statuses"
                options={Object.values(ACCOUNT_STATUS).map((s) => ({ label: s, value: s }))}
              />
            </div>
            {user?.role === ROLES.SUPER_ADMIN && branches.length > 0 && (
              <div className="w-44">
                <Select
                  value={branchFilter}
                  onChange={(e) => {
                    setPage(1);
                    setBranchFilter(e.target.value);
                  }}
                  placeholder="All Branches"
                  options={branches.map((b) => ({ label: `${b.name} (${b.code})`, value: b._id }))}
                />
              </div>
            )}
          </div>

          {canCreate && (
            <div className="flex flex-wrap items-center gap-2">
              <Link to="/users/create">
                <Button leftIcon={<Plus className="h-4 w-4" />}>
                  Create User
                </Button>
              </Link>
              <Button variant="secondary" onClick={() => setModalOpen(true)}>
                Quick Add
              </Button>
            </div>
          )}
        </div>

        <DataTable
          data={employees}
          loading={loading}
          rowKey={(e) => getId(e)}
          emptyState={
            <EmptyState
              icon={<UserCheck className="h-5 w-5" />}
              title="No employees found"
              description="Add branch managers, team leaders, or telecallers in your authorized scope."
            />
          }
          columns={[
            {
              key: 'name',
              header: 'Employee',
              render: (e) => (
                <div>
                  <p className="font-semibold text-[#0F172A]">{e.fullName}</p>
                  <p className="text-xs text-[#334155]">
                    {e.email} {e.employeeId ? `• ${e.employeeId}` : ''}
                  </p>
                </div>
              ),
            },
            {
              key: 'role',
              header: 'Role & Extension',
              render: (e) => (
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="emerald">{formatRoleDisplayName(e.role)}</Badge>
                  {e.extensionNumber && (
                    <span className="rounded-md border border-white/60/20 neu-inset px-2 py-0.5 font-mono text-xs text-[#2563EB]">
                      Ext {e.extensionNumber}
                    </span>
                  )}
                </div>
              ),
            },
            {
              key: 'workload',
              header: 'Workload',
              render: (e) => (
                <span className="font-mono text-xs text-[#334155]">
                  {e.activeLeadCount ?? 0} / {e.maxLeadCapacity ?? 50} leads
                </span>
              ),
            },
            {
              key: 'workStatus',
              header: 'Availability',
              render: (e) => (
                <Badge variant={getStatusVariant(e.workStatus)}>{e.workStatus || 'AVAILABLE'}</Badge>
              ),
            },
            {
              key: 'status',
              header: 'Account',
              render: (e) => (
                <div>
                  <Badge variant={getStatusVariant(e.status)}>{e.status}</Badge>
                  {e.createdAt && (
                    <p className="mt-1 text-xs text-[#334155]">{formatDateTime(e.createdAt)}</p>
                  )}
                </div>
              ),
            },
            {
              key: 'actions',
              header: 'Actions',
              className: 'text-right',
              render: (e) =>
                canCreate && getId(e) !== getId(user) && e.role !== ROLES.SUPER_ADMIN ? (
                  <div className="flex flex-wrap justify-end gap-1.5">
                    {(e.invitationStatus === 'PENDING' || e.status === ACCOUNT_STATUS.PENDING_INVITATION) && (
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => handleResendInvitation(e)}
                      >
                        Resend Invite
                      </Button>
                    )}
                    {canManageExtensions && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setExtTarget(e);
                          setExtInput(e.extensionNumber || '');
                        }}
                      >
                        {e.extensionNumber ? 'Change Ext' : 'Assign Ext'}
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setPwTarget(e);
                        setPwInput('');
                      }}
                    >
                      Reset PW
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => handleToggleStatus(e)}>
                      {e.status === ACCOUNT_STATUS.ACTIVE ? 'Deactivate' : 'Activate'}
                    </Button>
                  </div>
                ) : (
                  <span className="text-xs text-[#334155]">—</span>
                ),
            },
          ]}
        />
        <Pagination meta={meta} onPageChange={setPage} />
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setInvitedResult(null);
        }}
        title={invitedResult ? 'Account Invitation Sent' : 'Invite Team Member'}
        description={
          invitedResult
            ? 'The invited user will set their own password via the invitation link.'
            : 'Creates a pending invitation scoped strictly to your branch/team.'
        }
      >
        {invitedResult ? (
          <div className="space-y-4 text-sm">
            <div className="rounded-2xl border border-emerald-600/30 bg-emerald-500/15 p-4 font-semibold text-emerald-900">
              {invitedResult.invitationDelivery?.sent
                ? "Account created successfully. An invitation has been sent to the user's registered email."
                : 'Account created, but invitation delivery failed. Please resend the invitation or use the development link below.'}
            </div>
            {invitedResult.invitationDelivery?.inviteUrl && (
              <div className="neu-inset rounded-2xl p-3.5 text-xs">
                <p className="font-bold text-[#0F172A]">Development Invitation Link</p>
                <p className="mt-1 break-all font-mono text-[#2563EB]">
                  {invitedResult.invitationDelivery.inviteUrl}
                </p>
              </div>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setInvitedResult(null)}>
                Invite Another
              </Button>
              <Button
                onClick={() => {
                  setModalOpen(false);
                  setInvitedResult(null);
                }}
              >
                Done
              </Button>
            </div>
          </div>
        ) : (
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Full Name"
              required
              value={formState.fullName}
              onChange={(e) => setFormState((s) => ({ ...s, fullName: e.target.value }))}
            />
            <Input
              label="Work Email"
              type="email"
              required
              value={formState.email}
              onChange={(e) => setFormState((s) => ({ ...s, email: e.target.value }))}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Phone (Optional)"
              value={formState.phone}
              onChange={(e) => setFormState((s) => ({ ...s, phone: e.target.value }))}
            />
            <Select
              label="Role"
              value={formState.role}
              onChange={(e) => setFormState((s) => ({ ...s, role: e.target.value }))}
              options={creatableRoles.map((r) => ({ label: r.replace('_', ' '), value: r }))}
            />
          </div>
          <div>
            <Select
              label="Assign Branch"
              value={formState.branchId || user?.branchId || ''}
              disabled={user?.role !== ROLES.SUPER_ADMIN}
              onChange={(e) => setFormState((s) => ({ ...s, branchId: e.target.value }))}
              placeholder="Select Branch"
              options={branches.map((b) => ({ label: `${b.name} (${b.code})`, value: b._id }))}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Designation"
              placeholder="Senior Telecaller"
              value={formState.designation}
              onChange={(e) => setFormState((s) => ({ ...s, designation: e.target.value }))}
            />
            <Input
              label="Max Lead Capacity"
              type="number"
              min={1}
              max={1000}
              value={formState.maxLeadCapacity}
              onChange={(e) => setFormState((s) => ({ ...s, maxLeadCapacity: Number(e.target.value) }))}
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Send Invitation
            </Button>
          </div>
        </form>
        )}
      </Modal>

      <Modal
        open={Boolean(extTarget)}
        onClose={() => setExtTarget(null)}
        title={extTarget ? `Assign Extension • ${extTarget.fullName}` : 'Assign Extension'}
      >
        <form onSubmit={handleAssignExtSubmit} className="space-y-4">
          <Input
            label="Extension Number (blank to auto-generate 1001+)"
            placeholder="1001"
            value={extInput}
            onChange={(e) => setExtInput(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setExtTarget(null)}>Cancel</Button>
            <Button type="submit" loading={submitting}>Save Extension</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(pwTarget)}
        onClose={() => setPwTarget(null)}
        title={pwTarget ? `Reset Password • ${pwTarget.fullName}` : 'Reset Password'}
      >
        <form onSubmit={handleResetPwSubmit} className="space-y-4">
          <Input
            label="New Password (min 8 chars, upper, lower, digit)"
            type="password"
            required
            value={pwInput}
            onChange={(e) => setPwInput(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setPwTarget(null)}>Cancel</Button>
            <Button type="submit" loading={submitting}>Update Password</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
