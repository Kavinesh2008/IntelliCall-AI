import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card, CardHeader } from '../../components/common/Card';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { Input } from '../../components/common/Input';
import { PageHeader } from '../../components/common/PageHeader';
import { Select } from '../../components/common/Select';
import { ACCOUNT_STATUS, ROLES, type UserRole } from '../../constants/enums';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { normalizeApiError } from '../../services/api/error';
import { branchService } from '../../services/branches/branchService';
import { employeeService } from '../../services/employees/employeeService';
import { teamService } from '../../services/teams/teamService';
import type { AuthUser, Branch, Team } from '../../types/api';

function getCreatableRoles(actorRole?: UserRole): UserRole[] {
  if (actorRole === ROLES.SUPER_ADMIN) {
    return [ROLES.BRANCH_ADMIN, ROLES.BRANCH_MANAGER];
  }
  if (actorRole === ROLES.BRANCH_ADMIN) {
    return [ROLES.BRANCH_MANAGER, ROLES.TEAM_LEADER, ROLES.TELECALLER, ROLES.EMPLOYEE];
  }
  if (actorRole === ROLES.BRANCH_MANAGER) {
    return [ROLES.TEAM_LEADER, ROLES.TELECALLER, ROLES.EMPLOYEE];
  }
  return [];
}

export const CreateUserPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const creatableRoles = useMemo(() => getCreatableRoles(user?.role), [user?.role]);
  const isBranchLocked = user?.role === ROLES.BRANCH_ADMIN || user?.role === ROLES.BRANCH_MANAGER;

  const [branches, setBranches] = useState<Branch[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [loadingMeta, setLoadingMeta] = useState(true);
  const [metaError, setMetaError] = useState<string | null>(null);

  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [createdSummary, setCreatedSummary] = useState<{
    user: AuthUser;
    tempPassword: string;
  } | null>(null);

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    role: creatableRoles[0] || (ROLES.TELECALLER as string),
    branchId: user?.branchId || '',
    teamId: '',
    employeeId: '',
    extensionNumber: '',
    password: '',
    confirmPassword: '',
    status: ACCOUNT_STATUS.ACTIVE as string,
  });

  useEffect(() => {
    setLoadingMeta(true);
    setMetaError(null);
    Promise.all([
      branchService.list({ limit: 100 }),
      teamService.list({ limit: 100 }).catch(() => ({ teams: [] as Team[] })),
    ])
      .then(([bRes, tRes]) => {
        setBranches(bRes.branches);
        setTeams(tRes.teams);
      })
      .catch((err) => setMetaError(normalizeApiError(err).message))
      .finally(() => setLoadingMeta(false));
  }, []);

  const filteredTeams = useMemo(() => {
    const activeBranchId = form.branchId || user?.branchId || '';
    if (!activeBranchId) return [];
    return teams.filter((t) => {
      const tBranch = typeof t.branchId === 'object' && t.branchId ? t.branchId._id : t.branchId;
      return String(tBranch) === String(activeBranchId);
    });
  }, [teams, form.branchId, user?.branchId]);

  const showExtensionField =
    form.role === ROLES.TELECALLER ||
    form.role === ROLES.TEAM_LEADER ||
    form.role === ROLES.EMPLOYEE;

  const resetForm = () => {
    setCreatedSummary(null);
    setFormError(null);
    setForm({
      fullName: '',
      email: '',
      phone: '',
      role: creatableRoles[0] || ROLES.TELECALLER,
      branchId: user?.branchId || '',
      teamId: '',
      employeeId: '',
      extensionNumber: '',
      password: '',
      confirmPassword: '',
      status: ACCOUNT_STATUS.ACTIVE,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (form.password !== form.confirmPassword) {
      setFormError('Password and Confirm Password do not match.');
      return;
    }

    if (!creatableRoles.includes(form.role as UserRole)) {
      setFormError('You are not authorized to create the selected role.');
      return;
    }

    setSubmitting(true);
    try {
      const effectiveBranchId = isBranchLocked ? user?.branchId : form.branchId;
      const created = await employeeService.create({
        fullName: form.fullName,
        email: form.email,
        password: form.password,
        role: form.role,
        status: form.status,
        ...(form.phone ? { phone: form.phone } : {}),
        ...(effectiveBranchId ? { branchId: effectiveBranchId } : {}),
        ...(form.teamId ? { teamId: form.teamId } : {}),
        ...(form.employeeId ? { employeeId: form.employeeId.toUpperCase() } : {}),
        ...(showExtensionField && form.extensionNumber
          ? { extensionNumber: form.extensionNumber }
          : {}),
      });

      setCreatedSummary({ user: created, tempPassword: form.password });
      showToast({
        title: 'User account created',
        description: `${created.fullName} (${created.role.replace('_', ' ')})`,
        variant: 'success',
      });
    } catch (err) {
      setFormError(normalizeApiError(err).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyCredentials = () => {
    if (!createdSummary) return;
    const text = `IntelliCall AI Login Credentials\nName: ${createdSummary.user.fullName}\nRole: ${createdSummary.user.role}\nEmail: ${createdSummary.user.email}\nTemporary Password: ${createdSummary.tempPassword}`;
    void navigator.clipboard.writeText(text);
    showToast({ title: 'Credentials copied to clipboard', variant: 'success' });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Role-Based Administration"
        title="Create User Account"
        description="Provision authorized subordinate accounts strictly within your organizational and branch hierarchy."
        actions={
          <Link to="/employees">
            <Button variant="secondary" leftIcon={<ArrowLeft className="h-4 w-4" />}>
              Back to User Management
            </Button>
          </Link>
        }
      />

      {metaError && <ErrorBanner message={metaError} />}

      {createdSummary ? (
        <Card className="mx-auto max-w-2xl space-y-5">
          <div className="flex items-start gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-700">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div>
              <h3 className="font-display text-xl font-extrabold text-[#0F172A]">
                Account Created Successfully
              </h3>
              <p className="mt-1 text-sm font-medium text-[#334155]">
                Copy the temporary login credentials now. For security, the password will not be
                displayed again.
              </p>
            </div>
          </div>

          <div className="neu-inset space-y-2.5 rounded-2xl p-5 text-sm">
            <div className="flex items-center justify-between">
              <span className="font-medium text-[#334155]">Full Name</span>
              <span className="font-bold text-[#0F172A]">{createdSummary.user.fullName}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-medium text-[#334155]">Email</span>
              <span className="font-bold text-[#0F172A]">{createdSummary.user.email}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-medium text-[#334155]">Assigned Role</span>
              <Badge variant="sky">{createdSummary.user.role}</Badge>
            </div>
            {createdSummary.user.employeeId && (
              <div className="flex items-center justify-between">
                <span className="font-medium text-[#334155]">Employee ID</span>
                <span className="font-mono font-bold text-[#0F172A]">{createdSummary.user.employeeId}</span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-3">
            <Button onClick={handleCopyCredentials} leftIcon={<Copy className="h-4 w-4" />}>
              Copy Login Credentials
            </Button>
            <Button variant="secondary" onClick={resetForm} leftIcon={<UserPlus className="h-4 w-4" />}>
              Create Another User
            </Button>
            <Link to="/employees">
              <Button variant="ghost">View User Directory</Button>
            </Link>
          </div>
        </Card>
      ) : (
        <Card className="mx-auto max-w-3xl">
          <CardHeader
            title="New Account Details"
            description={`Signed in as ${user?.role.replace('_', ' ')} — role & branch options are enforced by your permission scope.`}
            action={<ShieldCheck className="h-5 w-5 text-[#3B6FF5]" />}
          />

          {formError && (
            <div className="mb-5 rounded-2xl border border-rose-600/35 bg-rose-500/15 px-4 py-3 text-sm font-semibold text-rose-900">
              {formError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Full Name"
                required
                placeholder="Priya Nair"
                value={form.fullName}
                onChange={(e) => setForm((s) => ({ ...s, fullName: e.target.value }))}
              />
              <Input
                label="Email Address"
                type="email"
                required
                placeholder="priya.nair@company.com"
                value={form.email}
                onChange={(e) => setForm((s) => ({ ...s, email: e.target.value }))}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Phone Number"
                type="tel"
                placeholder="+91 98765 43210"
                value={form.phone}
                onChange={(e) => setForm((s) => ({ ...s, phone: e.target.value }))}
              />
              <Select
                label="Role"
                value={form.role}
                onChange={(e) => setForm((s) => ({ ...s, role: e.target.value as UserRole }))}
                options={creatableRoles.map((r) => ({
                  label: r.replace('_', ' '),
                  value: r,
                }))}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Select
                label="Branch"
                disabled={isBranchLocked || loadingMeta}
                value={isBranchLocked ? user?.branchId || '' : form.branchId}
                onChange={(e) =>
                  setForm((s) => ({ ...s, branchId: e.target.value, teamId: '' }))
                }
                options={[
                  { label: isBranchLocked ? user?.branchName || 'Assigned Branch' : 'Select Branch', value: isBranchLocked ? user?.branchId || '' : '' },
                  ...branches.map((b) => ({ label: `${b.name} (${b.code})`, value: b._id })),
                ]}
              />

              <Select
                label="Team (Optional)"
                disabled={loadingMeta || filteredTeams.length === 0}
                value={form.teamId}
                onChange={(e) => setForm((s) => ({ ...s, teamId: e.target.value }))}
                options={[
                  {
                    label:
                      filteredTeams.length === 0
                        ? 'No teams for selected branch'
                        : 'Unassigned / Select Team',
                    value: '',
                  },
                  ...filteredTeams.map((t) => ({ label: t.name, value: t._id })),
                ]}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <Input
                label="Employee ID (Optional)"
                placeholder="Auto-generated if blank"
                value={form.employeeId}
                onChange={(e) => setForm((s) => ({ ...s, employeeId: e.target.value }))}
              />
              {showExtensionField && (
                <Input
                  label="Extension (Optional)"
                  placeholder="e.g. 1005"
                  value={form.extensionNumber}
                  onChange={(e) => setForm((s) => ({ ...s, extensionNumber: e.target.value }))}
                />
              )}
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
              <Input
                label="Temporary Password"
                type={showPassword ? 'text' : 'password'}
                required
                placeholder="Min 8 chars, A-Z, a-z, 0-9"
                value={form.password}
                onChange={(e) => setForm((s) => ({ ...s, password: e.target.value }))}
                rightSlot={
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="rounded-md p-1 text-[#334155] hover:text-[#0F172A]"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                }
              />
              <Input
                label="Confirm Password"
                type={showPassword ? 'text' : 'password'}
                required
                placeholder="Re-enter password"
                value={form.confirmPassword}
                onChange={(e) => setForm((s) => ({ ...s, confirmPassword: e.target.value }))}
              />
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <Link to="/employees">
                <Button type="button" variant="secondary">
                  Cancel
                </Button>
              </Link>
              <Button type="submit" loading={submitting} leftIcon={<UserPlus className="h-4 w-4" />}>
                Create Account
              </Button>
            </div>
          </form>
        </Card>
      )}
    </div>
  );
};
