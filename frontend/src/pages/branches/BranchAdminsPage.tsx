import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Plus,
  Search,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { Badge, getStatusVariant } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { DataTable } from '../../components/common/DataTable';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { Input } from '../../components/common/Input';
import { Modal } from '../../components/common/Modal';
import { PageHeader } from '../../components/common/PageHeader';
import { Pagination } from '../../components/common/Pagination';
import { Select } from '../../components/common/Select';
import { ACCOUNT_STATUS, ROLES } from '../../constants/enums';
import { useToast } from '../../contexts/ToastContext';
import { normalizeApiError } from '../../services/api/error';
import { branchService } from '../../services/branches/branchService';
import { employeeService } from '../../services/employees/employeeService';
import type { AuthUser, Branch, PaginationMeta } from '../../types/api';
import { formatDateTime, getId } from '../../utils/format';

function getPasswordStrength(password: string): {
  score: number;
  label: string;
  color: string;
} {
  let score = 0;
  if (password.length >= 12) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/[0-9]/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 1) return { score: 1, label: 'Weak', color: 'bg-rose-500' };
  if (score === 2) return { score: 2, label: 'Fair', color: 'bg-amber-500' };
  if (score === 3) return { score: 3, label: 'Good', color: 'bg-[#3B6FF5]' };
  return { score: 4, label: 'Strong', color: 'bg-emerald-500' };
}

export const BranchAdminsPage: React.FC = () => {
  const { showToast } = useToast();

  const [admins, setAdmins] = useState<AuthUser[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [branchFilter, setBranchFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [detailTarget, setDetailTarget] = useState<AuthUser | null>(null);
  const [createdAdmin, setCreatedAdmin] = useState<{
    admin: AuthUser;
    branchName: string;
  } | null>(null);

  const [pwTarget, setPwTarget] = useState<AuthUser | null>(null);
  const [pwInput, setPwInput] = useState('');

  const [form, setForm] = useState({
    fullName: '',
    username: '',
    email: '',
    phone: '',
    branchId: '',
    status: ACCOUNT_STATUS.ACTIVE as string,
  });

  const activeBranches = useMemo(
    () => branches.filter((b) => b.status === 'ACTIVE'),
    [branches]
  );

  const branchNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const b of branches) {
      map.set(b._id, `${b.name} (${b.code})`);
    }
    return map;
  }, [branches]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [adminsRes, branchRes] = await Promise.all([
        employeeService.list({
          page,
          limit: 10,
          role: ROLES.BRANCH_ADMIN,
          ...(search ? { search } : {}),
          ...(branchFilter ? { branchId: branchFilter } : {}),
          ...(statusFilter ? { status: statusFilter } : {}),
        }),
        branchService.list({ limit: 100 }),
      ]);
      setAdmins(adminsRes.employees);
      setMeta(adminsRes.meta);
      setBranches(branchRes.branches);
    } catch (err) {
      setError(normalizeApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [page, search, branchFilter, statusFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openCreateModal = () => {
    setCreatedAdmin(null);
    setFormError(null);
    setForm({
      fullName: '',
      username: '',
      email: '',
      phone: '',
      branchId: activeBranches[0]?._id || '',
      status: ACCOUNT_STATUS.ACTIVE,
    });
    setModalOpen(true);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!form.branchId) {
      setFormError('Please select an active branch to assign this Branch Admin.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await employeeService.create({
        fullName: form.fullName.trim(),
        ...(form.username.trim() ? { username: form.username.trim().toLowerCase() } : {}),
        email: form.email.trim().toLowerCase(),
        ...(form.phone.trim() ? { phone: form.phone.trim() } : {}),
        branchId: form.branchId,
        status: form.status,
        role: ROLES.BRANCH_ADMIN,
      });

      const assignedBranchName =
        branchNameMap.get(form.branchId) || created.branchName || 'Assigned Branch';

      setCreatedAdmin({ admin: created, branchName: assignedBranchName });
      showToast({
        title: 'Branch Admin Invited',
        description: `${created.fullName} assigned to ${assignedBranchName}`,
        variant: 'success',
      });
      await loadData();
    } catch (err) {
      setFormError(normalizeApiError(err).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendInvitation = async (target: AuthUser) => {
    try {
      const res = await employeeService.resendInvitation(getId(target));
      const assignedBranchName =
        (target.branchId && branchNameMap.get(target.branchId)) ||
        target.branchName ||
        'Assigned Branch';
      setCreatedAdmin({
        admin: { ...res.user, invitationDelivery: res.invitationDelivery },
        branchName: assignedBranchName,
      });
      setModalOpen(true);
      showToast({
        title: res.invitationDelivery?.sent
          ? 'Invitation resent to email'
          : 'Invitation link refreshed',
        description: res.invitationDelivery?.sent
          ? `Sent to ${target.email}`
          : res.invitationDelivery?.reason || 'Email provider not configured',
        variant: res.invitationDelivery?.sent ? 'success' : 'info',
      });
      await loadData();
    } catch (err) {
      showToast({
        title: 'Resend failed',
        description: normalizeApiError(err).message,
        variant: 'error',
      });
    }
  };

  const handleStatusToggle = async (target: AuthUser) => {
    const nextStatus =
      target.status === ACCOUNT_STATUS.ACTIVE ? ACCOUNT_STATUS.INACTIVE : ACCOUNT_STATUS.ACTIVE;
    try {
      await employeeService.updateStatus(getId(target), nextStatus);
      showToast({ title: `Account marked ${nextStatus}`, variant: 'success' });
      await loadData();
    } catch (err) {
      showToast({
        title: 'Status update failed',
        description: normalizeApiError(err).message,
        variant: 'error',
      });
    }
  };

  const handleResetPwSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pwTarget) return;
    setSubmitting(true);
    try {
      await employeeService.resetPassword(getId(pwTarget), pwInput);
      showToast({ title: 'Branch Admin password reset', variant: 'success' });
      setPwTarget(null);
      setPwInput('');
    } catch (err) {
      showToast({
        title: 'Password reset failed',
        description: normalizeApiError(err).message,
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Organization Administration"
        title="Branch Admins"
        description="Create and manage Branch Admin accounts assigned to your organization branches."
        actions={
          <Button onClick={openCreateModal} leftIcon={<Plus className="h-4 w-4" />}>
            + Create Branch Admin
          </Button>
        }
      />

      {error && <ErrorBanner message={error} onRetry={loadData} />}

      <Card>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            <div className="relative min-w-[220px] max-w-sm flex-1">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#334155]" />
              <input
                value={search}
                onChange={(e) => {
                  setPage(1);
                  setSearch(e.target.value);
                }}
                placeholder="Search name, username, or email..."
                className="neu-inset h-10 w-full rounded-xl border border-white/60/20 pl-9 pr-3 text-sm text-[#0F172A] focus:border-[#3B6FF5] focus:outline-none"
              />
            </div>

            {branches.length > 0 && (
              <div className="w-48">
                <Select
                  value={branchFilter}
                  onChange={(e) => {
                    setPage(1);
                    setBranchFilter(e.target.value);
                  }}
                  placeholder="All Branches"
                  options={branches.map((b) => ({
                    label: `${b.name} (${b.code})`,
                    value: b._id,
                  }))}
                />
              </div>
            )}

            <div className="w-40">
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
          </div>
        </div>

        <DataTable
          data={admins}
          loading={loading}
          rowKey={(a) => getId(a)}
          emptyState={
            <EmptyState
              icon={<UserCheck className="h-6 w-6" />}
              title="No Branch Admins found"
              description="Create a Branch Admin and assign them to an active branch."
              action={
                <Button onClick={openCreateModal} leftIcon={<Plus className="h-4 w-4" />}>
                  + Create Branch Admin
                </Button>
              }
            />
          }
          columns={[
            {
              key: 'name',
              header: 'Branch Admin',
              render: (a) => (
                <div>
                  <p className="font-bold text-[#0F172A]">{a.fullName}</p>
                  <p className="text-xs font-medium text-[#334155]">
                    {a.username ? `@${a.username} • ` : ''}
                    {a.email}
                  </p>
                </div>
              ),
            },
            {
              key: 'branch',
              header: 'Assigned Branch',
              render: (a) => (
                <span className="text-sm font-semibold text-[#0F172A]">
                  {(a.branchId && branchNameMap.get(a.branchId)) ||
                    a.branchName ||
                    'Unassigned'}
                </span>
              ),
            },
            {
              key: 'status',
              header: 'Status & Invitation',
              render: (a) => (
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant={getStatusVariant(a.status)}>{a.status}</Badge>
                    <Badge variant={a.invitationStatus === 'PENDING' ? 'amber' : 'emerald'}>
                      {a.invitationStatus === 'PENDING' ? 'Invite Pending' : 'Accepted'}
                    </Badge>
                  </div>
                  {a.invitationStatus === 'PENDING' && a.invitationExpiresAt ? (
                    <p className="text-xs text-[#334155]">
                      Expires: {formatDateTime(a.invitationExpiresAt)}
                    </p>
                  ) : (
                    a.createdAt && (
                      <p className="text-xs text-[#334155]">Created: {formatDateTime(a.createdAt)}</p>
                    )
                  )}
                </div>
              ),
            },
            {
              key: 'actions',
              header: 'Actions',
              className: 'text-right',
              render: (a) => (
                <div className="flex flex-wrap justify-end gap-2">
                  {(a.invitationStatus === 'PENDING' || a.status === ACCOUNT_STATUS.PENDING_INVITATION) && (
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => handleResendInvitation(a)}
                    >
                      Resend Invite
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => handleStatusToggle(a)}
                  >
                    {a.status === ACCOUNT_STATUS.ACTIVE ? 'Deactivate' : 'Activate'}
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setDetailTarget(a)}
                  >
                    Details
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setPwTarget(a);
                      setPwInput('');
                    }}
                  >
                    Reset Password
                  </Button>
                </div>
              ),
            },
          ]}
        />

        <Pagination meta={meta} onPageChange={setPage} />
      </Card>

      {/* Create Branch Admin Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={createdAdmin ? 'Branch Admin Created' : 'Create Branch Admin'}
        description={
          createdAdmin
            ? 'Branch Admin account has been provisioned.'
            : 'Role is automatically assigned as BRANCH_ADMIN on the server.'
        }
        maxWidthClass="max-w-2xl"
      >
        {createdAdmin ? (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-2xl border border-emerald-600/30 bg-emerald-500/15 p-4">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-800" />
              <div className="text-sm font-semibold text-emerald-900">
                <p>
                  {createdAdmin.admin.invitationDelivery?.sent
                    ? "Account created successfully. An invitation has been sent to the user's registered email."
                    : 'Account created, but invitation delivery failed. Please resend the invitation or use the development link below.'}
                </p>
                {createdAdmin.admin.invitationDelivery && !createdAdmin.admin.invitationDelivery.sent && (
                  <p className="mt-1 text-xs font-medium text-amber-900">
                    Reason: {createdAdmin.admin.invitationDelivery.reason || 'Email provider not configured'}
                  </p>
                )}
              </div>
            </div>

            {createdAdmin.admin.invitationDelivery?.inviteUrl && (
              <div className="neu-inset rounded-2xl p-3.5 text-xs">
                <p className="font-bold text-[#0F172A]">Development Invitation Link</p>
                <p className="mt-1 break-all font-mono text-[#2563EB]">
                  {createdAdmin.admin.invitationDelivery.inviteUrl}
                </p>
              </div>
            )}

            <div className="neu-inset space-y-2.5 rounded-2xl p-4 text-sm">
              <div className="flex justify-between">
                <span className="text-[#334155]">Full Name</span>
                <span className="font-bold text-[#0F172A]">{createdAdmin.admin.fullName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#334155]">Username</span>
                <span className="font-mono font-bold text-[#0F172A]">
                  @{createdAdmin.admin.username || '—'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#334155]">Email</span>
                <span className="font-semibold text-[#0F172A]">{createdAdmin.admin.email}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#334155]">Assigned Branch</span>
                <span className="font-bold text-[#0F172A]">{createdAdmin.branchName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#334155]">Account Status</span>
                <Badge variant={getStatusVariant(createdAdmin.admin.status)}>
                  {createdAdmin.admin.status}
                </Badge>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={openCreateModal}>
                Create Another
              </Button>
              <Button onClick={() => setModalOpen(false)}>Done</Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleCreate} className="space-y-4">
            {formError && (
              <div className="rounded-xl border border-rose-600/35 bg-rose-500/15 px-3.5 py-2.5 text-sm font-semibold text-rose-900">
                {formError}
              </div>
            )}

            {activeBranches.length === 0 && (
              <div className="rounded-xl border border-amber-600/35 bg-amber-500/15 px-3.5 py-2.5 text-sm font-semibold text-amber-900">
                No active branches exist yet. Create and activate a branch first before assigning a
                Branch Admin.
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Full Name"
                required
                placeholder="Arjun Menon"
                value={form.fullName}
                onChange={(e) => setForm((s) => ({ ...s, fullName: e.target.value }))}
              />
              <Input
                label="Username"
                required
                placeholder="arjun.coimbatore"
                value={form.username}
                onChange={(e) => setForm((s) => ({ ...s, username: e.target.value }))}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Email Address"
                type="email"
                required
                placeholder="arjun@company.com"
                value={form.email}
                onChange={(e) => setForm((s) => ({ ...s, email: e.target.value }))}
              />
              <Input
                label="Phone Number"
                type="tel"
                required
                placeholder="+91 98765 43210"
                value={form.phone}
                onChange={(e) => setForm((s) => ({ ...s, phone: e.target.value }))}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Select
                label="Select Branch"
                required
                value={form.branchId}
                onChange={(e) => setForm((s) => ({ ...s, branchId: e.target.value }))}
                placeholder="Select active branch"
                options={activeBranches.map((b) => ({
                  label: `${b.name} (${b.code})`,
                  value: b._id,
                }))}
              />
              <Select
                label="Account Status"
                value={form.status}
                onChange={(e) => setForm((s) => ({ ...s, status: e.target.value }))}
                options={[
                  { label: 'ACTIVE', value: ACCOUNT_STATUS.ACTIVE },
                  { label: 'INACTIVE', value: ACCOUNT_STATUS.INACTIVE },
                ]}
              />
            </div>

            <div className="flex items-center justify-between border-t border-white/60/20 pt-3">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#334155]">
                <ShieldCheck className="h-4 w-4 text-[#2563EB]" /> Invitation sent for BRANCH_ADMIN (user sets their own password)
              </span>
              <div className="flex gap-2">
                <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" loading={submitting} disabled={activeBranches.length === 0}>
                  Create & Invite Branch Admin
                </Button>
              </div>
            </div>
          </form>
        )}
      </Modal>

      {/* Branch Admin Details Modal */}
      <Modal
        open={Boolean(detailTarget)}
        onClose={() => setDetailTarget(null)}
        title="Branch Admin Details"
        description={detailTarget ? detailTarget.email : ''}
      >
        {detailTarget && (
          <div className="space-y-3 text-sm">
            <div className="neu-inset flex justify-between rounded-2xl p-3">
              <span className="text-[#334155]">Name</span>
              <span className="font-bold text-[#0F172A]">{detailTarget.fullName}</span>
            </div>
            <div className="neu-inset flex justify-between rounded-2xl p-3">
              <span className="text-[#334155]">Email</span>
              <span className="font-semibold text-[#0F172A]">{detailTarget.email}</span>
            </div>
            <div className="neu-inset flex justify-between rounded-2xl p-3">
              <span className="text-[#334155]">Assigned Branch</span>
              <span className="font-semibold text-[#0F172A]">
                {detailTarget.branchName || (detailTarget.branchId ? branchNameMap.get(String(detailTarget.branchId)) : null) || 'Unassigned'}
              </span>
            </div>
            <div className="neu-inset flex justify-between rounded-2xl p-3">
              <span className="text-[#334155]">Created Date</span>
              <span className="text-[#0F172A]">
                {detailTarget.createdAt ? formatDateTime(detailTarget.createdAt) : '—'}
              </span>
            </div>
            <div className="neu-inset flex justify-between rounded-2xl p-3">
              <span className="text-[#334155]">Created By</span>
              <span className="text-[#0F172A]">
                {typeof detailTarget.createdBy === 'object' && detailTarget.createdBy
                  ? detailTarget.createdBy.fullName
                  : detailTarget.createdBy || 'Super Admin'}
              </span>
            </div>
            <div className="neu-inset flex justify-between rounded-2xl p-3">
              <span className="text-[#334155]">Invitation Status</span>
              <Badge variant={detailTarget.invitationStatus === 'PENDING' ? 'amber' : 'emerald'}>
                {detailTarget.invitationStatus || 'ACCEPTED'}
              </Badge>
            </div>
            <div className="neu-inset flex justify-between rounded-2xl p-3">
              <span className="text-[#334155]">Account Status</span>
              <Badge variant={getStatusVariant(detailTarget.status)}>{detailTarget.status}</Badge>
            </div>
          </div>
        )}
      </Modal>

      {/* Reset Password Modal */}
      <Modal
        open={Boolean(pwTarget)}
        onClose={() => setPwTarget(null)}
        title="Reset Branch Admin Password"
        description={pwTarget ? `Reset password for ${pwTarget.fullName}` : ''}
      >
        <form onSubmit={handleResetPwSubmit} className="space-y-4">
          <Input
            label="New Password"
            type="password"
            required
            hint="Min 8 chars (12+ recommended with uppercase, lowercase, digit, symbol)"
            value={pwInput}
            onChange={(e) => setPwInput(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setPwTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Update Password
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
