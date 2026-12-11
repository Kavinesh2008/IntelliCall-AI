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
  const [showPassword, setShowPassword] = useState(false);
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
    password: '',
    confirmPassword: '',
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

  const strength = useMemo(() => getPasswordStrength(form.password), [form.password]);

  const openCreateModal = () => {
    setCreatedAdmin(null);
    setFormError(null);
    setForm({
      fullName: '',
      username: '',
      email: '',
      phone: '',
      branchId: activeBranches[0]?._id || '',
      password: '',
      confirmPassword: '',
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
    if (form.password !== form.confirmPassword) {
      setFormError('Password and Confirm Password do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await employeeService.create({
        fullName: form.fullName.trim(),
        username: form.username.trim().toLowerCase(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
        branchId: form.branchId,
        password: form.password,
        status: form.status,
        role: ROLES.BRANCH_ADMIN,
      });

      const assignedBranchName =
        branchNameMap.get(form.branchId) || created.branchName || 'Assigned Branch';

      setCreatedAdmin({ admin: created, branchName: assignedBranchName });
      showToast({
        title: 'Branch Admin Created',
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
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#A5B4C8]" />
              <input
                value={search}
                onChange={(e) => {
                  setPage(1);
                  setSearch(e.target.value);
                }}
                placeholder="Search name, username, or email..."
                className="neu-inset h-10 w-full rounded-xl border border-slate-700/60/20 pl-9 pr-3 text-sm text-[#F8FAFC] focus:border-[#3B6FF5] focus:outline-none"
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
                  <p className="font-bold text-[#F8FAFC]">{a.fullName}</p>
                  <p className="text-xs font-medium text-[#A5B4C8]">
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
                <span className="text-sm font-semibold text-[#F8FAFC]">
                  {(a.branchId && branchNameMap.get(a.branchId)) ||
                    a.branchName ||
                    'Unassigned'}
                </span>
              ),
            },
            {
              key: 'status',
              header: 'Account Status',
              render: (a) => (
                <div>
                  <Badge variant={getStatusVariant(a.status)}>{a.status}</Badge>
                  {a.createdAt && (
                    <p className="mt-1 text-xs text-[#A5B4C8]">{formatDateTime(a.createdAt)}</p>
                  )}
                </div>
              ),
            },
            {
              key: 'actions',
              header: 'Actions',
              className: 'text-right',
              render: (a) => (
                <div className="flex justify-end gap-2">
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
              <p className="text-sm font-semibold text-emerald-900">
                Branch Admin account is ready. Share the login identifier with the administrator
                securely.
              </p>
            </div>

            <div className="neu-inset space-y-2.5 rounded-2xl p-4 text-sm">
              <div className="flex justify-between">
                <span className="text-[#A5B4C8]">Full Name</span>
                <span className="font-bold text-[#F8FAFC]">{createdAdmin.admin.fullName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#A5B4C8]">Username</span>
                <span className="font-mono font-bold text-[#F8FAFC]">
                  @{createdAdmin.admin.username || '—'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#A5B4C8]">Email</span>
                <span className="font-semibold text-[#F8FAFC]">{createdAdmin.admin.email}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#A5B4C8]">Assigned Branch</span>
                <span className="font-bold text-[#F8FAFC]">{createdAdmin.branchName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#A5B4C8]">Account Status</span>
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
              <div className="rounded-xl border border-rose-600/35 bg-rose-500/15 px-3.5 py-2.5 text-sm font-semibold text-rose-200">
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

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Input
                  label="Password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  placeholder="12+ chars, upper, lower, digit, symbol"
                  value={form.password}
                  onChange={(e) => setForm((s) => ({ ...s, password: e.target.value }))}
                  rightSlot={
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      className="rounded-md p-1 text-[#A5B4C8] hover:text-[#F8FAFC]"
                      aria-label="Toggle password visibility"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  }
                />
                {form.password.length > 0 && (
                  <div className="mt-2 space-y-1">
                    <div className="grid grid-cols-4 gap-1.5">
                      {[1, 2, 3, 4].map((lvl) => (
                        <div
                          key={lvl}
                          className={`h-1.5 rounded-full transition ${
                            lvl <= strength.score ? strength.color : 'bg-[#17243A]/20'
                          }`}
                        />
                      ))}
                    </div>
                    <p className="text-xs font-semibold text-[#A5B4C8]">
                      Strength: <span className="text-[#F8FAFC]">{strength.label}</span>
                    </p>
                  </div>
                )}
              </div>

              <Input
                label="Confirm Password"
                type={showPassword ? 'text' : 'password'}
                required
                placeholder="Re-enter password"
                value={form.confirmPassword}
                onChange={(e) => setForm((s) => ({ ...s, confirmPassword: e.target.value }))}
              />
            </div>

            <div className="flex items-center justify-between border-t border-slate-700/60/20 pt-3">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A5B4C8]">
                <ShieldCheck className="h-4 w-4 text-[#38BDF8]" /> Role assigned: BRANCH_ADMIN
              </span>
              <div className="flex gap-2">
                <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" loading={submitting} disabled={activeBranches.length === 0}>
                  Create Branch Admin
                </Button>
              </div>
            </div>
          </form>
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
