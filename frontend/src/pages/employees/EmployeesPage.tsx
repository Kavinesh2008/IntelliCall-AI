import React, { useCallback, useEffect, useState } from 'react';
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
import { getId } from '../../utils/format';

export const EmployeesPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const canCreate = user?.role === ROLES.SUPER_ADMIN || user?.role === ROLES.BRANCH_MANAGER;

  const [employees, setEmployees] = useState<AuthUser[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formState, setFormState] = useState({
    fullName: '',
    email: '',
    password: '',
    phone: '',
    role: ROLES.TELECALLER as string,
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
  }, [page, search, roleFilter, statusFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await employeeService.create({
        fullName: formState.fullName,
        email: formState.email,
        password: formState.password,
        role: formState.role,
        maxLeadCapacity: Number(formState.maxLeadCapacity || 50),
        ...(formState.phone ? { phone: formState.phone } : {}),
        ...(formState.branchId || user?.branchId
          ? { branchId: formState.branchId || user?.branchId }
          : {}),
        ...(formState.designation ? { designation: formState.designation } : {}),
      });
      showToast({ title: 'Employee account created', variant: 'success' });
      setModalOpen(false);
      await loadData();
    } catch (err) {
      showToast({ title: 'Creation failed', description: normalizeApiError(err).message, variant: 'error' });
    } finally {
      setSubmitting(false);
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

  const creatableRoles =
    user?.role === ROLES.SUPER_ADMIN
      ? [ROLES.BRANCH_MANAGER, ROLES.TEAM_LEADER, ROLES.TELECALLER, ROLES.EMPLOYEE]
      : [ROLES.TEAM_LEADER, ROLES.TELECALLER, ROLES.EMPLOYEE];

  return (
    <div className="space-y-5">
      {error && <ErrorBanner message={error} onRetry={loadData} />}

      <Card>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            <div className="relative min-w-[220px] flex-1 max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#9BAAA2]" />
              <input
                value={search}
                onChange={(e) => {
                  setPage(1);
                  setSearch(e.target.value);
                }}
                placeholder="Search name, email, or employee code..."
                className="h-10 w-full rounded-xl border border-white/10 bg-[#0B100E] pl-9 pr-3 text-sm text-[#F5F8F6] focus:border-[#00C878] focus:outline-none"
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
          </div>

          {canCreate && (
            <Button onClick={() => setModalOpen(true)} leftIcon={<Plus className="h-4 w-4" />}>
              Add Employee
            </Button>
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
                  <p className="font-semibold text-[#F5F8F6]">{e.fullName}</p>
                  <p className="text-xs text-[#9BAAA2]">{e.email}</p>
                </div>
              ),
            },
            {
              key: 'role',
              header: 'Role',
              render: (e) => <Badge variant="emerald">{e.role.replace('_', ' ')}</Badge>,
            },
            {
              key: 'workload',
              header: 'Workload',
              render: (e) => (
                <span className="font-mono text-xs text-[#9BAAA2]">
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
              render: (e) => <Badge variant={getStatusVariant(e.status)}>{e.status}</Badge>,
            },
            {
              key: 'actions',
              header: 'Actions',
              className: 'text-right',
              render: (e) =>
                canCreate && getId(e) !== getId(user) && e.role !== ROLES.SUPER_ADMIN ? (
                  <Button size="sm" variant="outline" onClick={() => handleToggleStatus(e)}>
                    {e.status === ACCOUNT_STATUS.ACTIVE ? 'Deactivate' : 'Activate'}
                  </Button>
                ) : (
                  <span className="text-xs text-[#9BAAA2]">—</span>
                ),
            },
          ]}
        />
        <Pagination meta={meta} onPageChange={setPage} />
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add Employee Account"
        description="Creates an organization-scoped account with bcrypt password hashing."
      >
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
              label="Initial Password"
              type="password"
              required
              placeholder="Min 8 chars, upper, lower, digit"
              value={formState.password}
              onChange={(e) => setFormState((s) => ({ ...s, password: e.target.value }))}
            />
            <Input
              label="Phone (Optional)"
              value={formState.phone}
              onChange={(e) => setFormState((s) => ({ ...s, phone: e.target.value }))}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Role"
              value={formState.role}
              onChange={(e) => setFormState((s) => ({ ...s, role: e.target.value }))}
              options={creatableRoles.map((r) => ({ label: r.replace('_', ' '), value: r }))}
            />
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
              Create Employee
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
