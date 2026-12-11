import React, { useCallback, useEffect, useState } from 'react';
import { Edit3, MapPin, Plus, Search } from 'lucide-react';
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
import { BRANCH_STATUS, ROLES } from '../../constants/enums';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { normalizeApiError } from '../../services/api/error';
import { branchService } from '../../services/branches/branchService';
import type { Branch, PaginationMeta } from '../../types/api';
import { formatDate } from '../../utils/format';

export const BranchesPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isSuperAdmin = user?.role === ROLES.SUPER_ADMIN;

  const [branches, setBranches] = useState<Branch[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingBranch, setEditingBranch] = useState<Branch | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formState, setFormState] = useState({
    name: '',
    code: '',
    phone: '',
    email: '',
    city: '',
    timezone: 'Asia/Kolkata',
  });

  const loadBranches = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await branchService.list({
        page,
        limit: 10,
        ...(search ? { search } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
      });
      setBranches(res.branches);
      setMeta(res.meta);
    } catch (err) {
      setError(normalizeApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter]);

  useEffect(() => {
    void loadBranches();
  }, [loadBranches]);

  const openCreate = () => {
    setEditingBranch(null);
    setFormState({ name: '', code: '', phone: '', email: '', city: '', timezone: 'Asia/Kolkata' });
    setModalOpen(true);
  };

  const openEdit = (b: Branch) => {
    setEditingBranch(b);
    setFormState({
      name: b.name,
      code: b.code,
      phone: b.phone,
      email: b.email || '',
      city: b.address?.city || '',
      timezone: b.timezone || 'Asia/Kolkata',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        name: formState.name,
        code: formState.code.toUpperCase(),
        phone: formState.phone,
        timezone: formState.timezone,
        ...(formState.email ? { email: formState.email } : {}),
        ...(formState.city ? { address: { city: formState.city } } : {}),
      };
      if (editingBranch) {
        await branchService.update(editingBranch._id, payload);
        showToast({ title: 'Branch updated', variant: 'success' });
      } else {
        await branchService.create(payload);
        showToast({ title: 'Branch created', variant: 'success' });
      }
      setModalOpen(false);
      await loadBranches();
    } catch (err) {
      showToast({ title: 'Branch error', description: normalizeApiError(err).message, variant: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const toggleStatus = async (b: Branch) => {
    const next = b.status === BRANCH_STATUS.ACTIVE ? BRANCH_STATUS.INACTIVE : BRANCH_STATUS.ACTIVE;
    try {
      await branchService.updateStatus(b._id, next);
      showToast({ title: `Branch ${next.toLowerCase()}`, variant: 'success' });
      await loadBranches();
    } catch (err) {
      showToast({ title: 'Status update failed', description: normalizeApiError(err).message, variant: 'error' });
    }
  };

  return (
    <div className="space-y-5">
      {error && <ErrorBanner message={error} onRetry={loadBranches} />}

      <Card>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            <div className="relative min-w-[220px] flex-1 max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#A5B4C8]" />
              <input
                value={search}
                onChange={(e) => {
                  setPage(1);
                  setSearch(e.target.value);
                }}
                placeholder="Search branch name or code..."
                className="h-10 w-full rounded-xl border border-slate-700/60/20 neu-inset pl-9 pr-3 text-sm text-[#F8FAFC] focus:border-[#3B6FF5] focus:outline-none"
              />
            </div>
            <div className="w-40">
              <Select
                value={statusFilter}
                onChange={(e) => {
                  setPage(1);
                  setStatusFilter(e.target.value);
                }}
                placeholder="All Statuses"
                options={[
                  { label: 'Active', value: BRANCH_STATUS.ACTIVE },
                  { label: 'Inactive', value: BRANCH_STATUS.INACTIVE },
                ]}
              />
            </div>
          </div>

          {isSuperAdmin && (
            <Button onClick={openCreate} leftIcon={<Plus className="h-4 w-4" />}>
              Add Branch
            </Button>
          )}
        </div>

        <DataTable
          data={branches}
          loading={loading}
          rowKey={(b) => b._id}
          emptyState={
            <EmptyState
              icon={<MapPin className="h-5 w-5" />}
              title="No branches configured"
              description="Branches separate regional telecalling operations, teams, and working hours."
              action={
                isSuperAdmin ? (
                  <Button onClick={openCreate} leftIcon={<Plus className="h-4 w-4" />}>
                    Create Branch
                  </Button>
                ) : undefined
              }
            />
          }
          columns={[
            {
              key: 'name',
              header: 'Branch',
              render: (b) => (
                <div>
                  <p className="font-semibold text-[#F8FAFC]">{b.name}</p>
                  <p className="font-mono text-xs text-[#38BDF8]">{b.code}</p>
                </div>
              ),
            },
            {
              key: 'phone',
              header: 'Contact & City',
              render: (b) => (
                <div className="text-xs">
                  <p>{b.phone}</p>
                  <p className="text-[#A5B4C8]">{b.address?.city || b.timezone || '—'}</p>
                </div>
              ),
            },
            {
              key: 'manager',
              header: 'Leadership',
              render: (b) => (
                <div className="text-xs text-[#A5B4C8]">
                  <p>Admin: {typeof b.adminId === 'object' && b.adminId ? b.adminId.fullName : '—'}</p>
                  <p>Manager: {typeof b.managerId === 'object' && b.managerId ? b.managerId.fullName : 'Unassigned'}</p>
                </div>
              ),
            },
            {
              key: 'status',
              header: 'Status',
              render: (b) => <Badge variant={getStatusVariant(b.status)}>{b.status}</Badge>,
            },
            {
              key: 'created',
              header: 'Created',
              render: (b) => <span className="text-xs text-[#A5B4C8]">{formatDate(b.createdAt)}</span>,
            },
            {
              key: 'actions',
              header: 'Actions',
              className: 'text-right',
              render: (b) =>
                isSuperAdmin ? (
                  <div className="flex justify-end gap-2">
                    <Button size="sm" variant="secondary" onClick={() => openEdit(b)} leftIcon={<Edit3 className="h-3.5 w-3.5" />}>
                      Edit
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => toggleStatus(b)}>
                      {b.status === BRANCH_STATUS.ACTIVE ? 'Deactivate' : 'Activate'}
                    </Button>
                  </div>
                ) : (
                  <span className="text-xs text-[#A5B4C8]">Scoped Read</span>
                ),
            },
          ]}
        />
        <Pagination meta={meta} onPageChange={setPage} />
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingBranch ? 'Edit Branch' : 'Create Branch'}
        description="Configure branch code, caller routing phone, and operating timezone."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Branch Name"
              required
              value={formState.name}
              onChange={(e) => setFormState((s) => ({ ...s, name: e.target.value }))}
            />
            <Input
              label="Branch Code"
              required
              placeholder="BLR_HQ"
              value={formState.code}
              onChange={(e) => setFormState((s) => ({ ...s, code: e.target.value.toUpperCase() }))}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Phone Number"
              required
              placeholder="+918040001001"
              value={formState.phone}
              onChange={(e) => setFormState((s) => ({ ...s, phone: e.target.value }))}
            />
            <Input
              label="Branch Email (Optional)"
              type="email"
              value={formState.email}
              onChange={(e) => setFormState((s) => ({ ...s, email: e.target.value }))}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="City"
              placeholder="Bengaluru"
              value={formState.city}
              onChange={(e) => setFormState((s) => ({ ...s, city: e.target.value }))}
            />
            <Input
              label="Timezone"
              value={formState.timezone}
              onChange={(e) => setFormState((s) => ({ ...s, timezone: e.target.value }))}
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              {editingBranch ? 'Update Branch' : 'Create Branch'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
