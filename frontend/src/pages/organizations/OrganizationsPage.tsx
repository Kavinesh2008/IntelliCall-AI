import React, { useCallback, useEffect, useState } from 'react';
import { Building2, Edit3, Plus, Search } from 'lucide-react';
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
import { ORGANIZATION_STATUS } from '../../constants/enums';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { normalizeApiError } from '../../services/api/error';
import { organizationService } from '../../services/organizations/organizationService';
import type { Organization, PaginationMeta } from '../../types/api';
import { formatDate } from '../../utils/format';

export const OrganizationsPage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingOrg, setEditingOrg] = useState<Organization | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formState, setFormState] = useState({
    name: '',
    code: '',
    industry: '',
    contactEmail: '',
    contactPhone: '',
    website: '',
  });

  const loadOrgs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await organizationService.list({
        page,
        limit: 10,
        ...(search ? { search } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
      });
      setOrganizations(res.organizations);
      setMeta(res.meta);
    } catch (err) {
      setError(normalizeApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter]);

  useEffect(() => {
    void loadOrgs();
  }, [loadOrgs]);

  const openCreate = () => {
    setEditingOrg(null);
    setFormState({ name: '', code: '', industry: '', contactEmail: '', contactPhone: '', website: '' });
    setModalOpen(true);
  };

  const openEdit = (org: Organization) => {
    setEditingOrg(org);
    setFormState({
      name: org.name,
      code: org.code,
      industry: org.industry || '',
      contactEmail: org.contactEmail,
      contactPhone: org.contactPhone,
      website: org.website || '',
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
        contactEmail: formState.contactEmail,
        contactPhone: formState.contactPhone,
        ...(formState.industry ? { industry: formState.industry.toUpperCase() } : {}),
        ...(formState.website ? { website: formState.website } : {}),
      };
      if (editingOrg) {
        await organizationService.update(editingOrg._id, payload);
        showToast({ title: 'Organization updated', variant: 'success' });
      } else {
        await organizationService.create(payload);
        await refreshUser();
        showToast({ title: 'Organization created', variant: 'success' });
      }
      setModalOpen(false);
      await loadOrgs();
    } catch (err) {
      showToast({ title: 'Save failed', description: normalizeApiError(err).message, variant: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const toggleStatus = async (org: Organization) => {
    const next = org.status === ORGANIZATION_STATUS.ACTIVE ? ORGANIZATION_STATUS.INACTIVE : ORGANIZATION_STATUS.ACTIVE;
    try {
      await organizationService.updateStatus(org._id, next);
      showToast({ title: `Organization marked ${next}`, variant: 'success' });
      await loadOrgs();
    } catch (err) {
      showToast({ title: 'Update failed', description: normalizeApiError(err).message, variant: 'error' });
    }
  };

  return (
    <div className="space-y-5">
      {error && <ErrorBanner message={error} onRetry={loadOrgs} />}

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
                placeholder="Search organizations..."
                className="h-10 w-full rounded-xl border border-slate-700/60/20 neu-inset pl-9 pr-3 text-sm text-[#F8FAFC] focus:border-[#3B6FF5] focus:outline-none"
              />
            </div>
            <div className="w-44">
              <Select
                value={statusFilter}
                onChange={(e) => {
                  setPage(1);
                  setStatusFilter(e.target.value);
                }}
                placeholder="All Statuses"
                options={[
                  { label: 'Active', value: ORGANIZATION_STATUS.ACTIVE },
                  { label: 'Inactive', value: ORGANIZATION_STATUS.INACTIVE },
                  { label: 'Suspended', value: ORGANIZATION_STATUS.SUSPENDED },
                ]}
              />
            </div>
          </div>

          {!user?.organizationId && (
            <Button onClick={openCreate} leftIcon={<Plus className="h-4 w-4" />}>
              Create Organization
            </Button>
          )}
        </div>

        <DataTable
          data={organizations}
          loading={loading}
          rowKey={(o) => o._id}
          emptyState={
            <EmptyState
              icon={<Building2 className="h-5 w-5" />}
              title="No organizations found"
              description="Create your primary organization to unlock multi-branch telecalling operations."
              action={
                !user?.organizationId ? (
                  <Button onClick={openCreate} leftIcon={<Plus className="h-4 w-4" />}>
                    Create Organization
                  </Button>
                ) : undefined
              }
            />
          }
          columns={[
            {
              key: 'name',
              header: 'Organization',
              render: (o) => (
                <div>
                  <p className="font-semibold text-[#F8FAFC]">{o.name}</p>
                  <p className="font-mono text-xs text-[#38BDF8]">{o.code}</p>
                </div>
              ),
            },
            {
              key: 'contact',
              header: 'Contact',
              render: (o) => (
                <div className="text-xs">
                  <p>{o.contactEmail}</p>
                  <p className="text-[#A5B4C8]">{o.contactPhone}</p>
                </div>
              ),
            },
            {
              key: 'plan',
              header: 'Limits',
              render: (o) => (
                <span className="text-xs text-[#A5B4C8]">
                  {o.limits?.maxBranches ?? '—'} branches • {o.limits?.maxEmployees ?? '—'} seats
                </span>
              ),
            },
            {
              key: 'status',
              header: 'Status',
              render: (o) => <Badge variant={getStatusVariant(o.status)}>{o.status}</Badge>,
            },
            {
              key: 'createdAt',
              header: 'Created',
              render: (o) => <span className="text-xs text-[#A5B4C8]">{formatDate(o.createdAt)}</span>,
            },
            {
              key: 'actions',
              header: 'Actions',
              className: 'text-right',
              render: (o) => (
                <div className="flex justify-end gap-2">
                  <Button size="sm" variant="secondary" onClick={() => openEdit(o)} leftIcon={<Edit3 className="h-3.5 w-3.5" />}>
                    Edit
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => toggleStatus(o)}>
                    {o.status === ORGANIZATION_STATUS.ACTIVE ? 'Deactivate' : 'Activate'}
                  </Button>
                </div>
              ),
            },
          ]}
        />
        <Pagination meta={meta} onPageChange={setPage} />
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingOrg ? 'Edit Organization' : 'Create Organization'}
        description="Organization code is uppercase alphanumeric and isolates all tenant data."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Organization Name"
              required
              value={formState.name}
              onChange={(e) => setFormState((s) => ({ ...s, name: e.target.value }))}
            />
            <Input
              label="Code"
              required
              placeholder="ACME_CORP"
              value={formState.code}
              onChange={(e) => setFormState((s) => ({ ...s, code: e.target.value.toUpperCase() }))}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Contact Email"
              type="email"
              required
              value={formState.contactEmail}
              onChange={(e) => setFormState((s) => ({ ...s, contactEmail: e.target.value }))}
            />
            <Input
              label="Contact Phone"
              required
              value={formState.contactPhone}
              onChange={(e) => setFormState((s) => ({ ...s, contactPhone: e.target.value }))}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Industry (Optional)"
              placeholder="FINTECH"
              value={formState.industry}
              onChange={(e) => setFormState((s) => ({ ...s, industry: e.target.value }))}
            />
            <Input
              label="Website (Optional)"
              placeholder="https://company.com"
              value={formState.website}
              onChange={(e) => setFormState((s) => ({ ...s, website: e.target.value }))}
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              {editingOrg ? 'Save Changes' : 'Create Organization'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
