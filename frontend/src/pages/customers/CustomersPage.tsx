import React, { useCallback, useEffect, useState } from 'react';
import { Download, FileUp, Plus, Search, Users } from 'lucide-react';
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
import { CUSTOMER_SOURCE, CUSTOMER_STATUS, CUSTOMER_TYPE, ROLES } from '../../constants/enums';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { normalizeApiError } from '../../services/api/error';
import { customerService } from '../../services/customers/customerService';
import type { Customer, PaginationMeta } from '../../types/api';
import { downloadCsvBlob, formatDateTime } from '../../utils/format';

export const CustomersPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const canMgmtCsv = [
    ROLES.SUPER_ADMIN,
    ROLES.BRANCH_ADMIN,
    ROLES.BRANCH_MANAGER,
    ROLES.TEAM_LEADER,
  ].includes(user?.role as typeof ROLES.SUPER_ADMIN);

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formState, setFormState] = useState({
    name: '',
    primaryPhone: '',
    email: '',
    company: '',
    location: '',
    source: CUSTOMER_SOURCE.MANUAL as string,
    customerType: CUSTOMER_TYPE.BUSINESS as string,
    initialNote: '',
  });

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailTab, setDetailTab] = useState<'overview' | 'leads' | 'calls' | 'followups' | 'timeline'>('overview');
  const [detailData, setDetailData] = useState<{
    customer: Customer;
    leads: Array<Record<string, unknown>>;
    calls: Array<Record<string, unknown>>;
    followUps: Array<Record<string, unknown>>;
  } | null>(null);
  const [noteInput, setNoteInput] = useState('');

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await customerService.list({
        page,
        limit: 10,
        ...(search ? { search } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
      });
      setCustomers(res.customers);
      setMeta(res.meta);
    } catch (err) {
      setError(normalizeApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter]);

  useEffect(() => {
    void loadCustomers();
  }, [loadCustomers]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await customerService.create({
        name: formState.name,
        primaryPhone: formState.primaryPhone,
        source: formState.source,
        customerType: formState.customerType,
        ...(formState.email ? { email: formState.email } : {}),
        ...(formState.company ? { company: formState.company } : {}),
        ...(formState.location ? { location: formState.location } : {}),
        ...(formState.initialNote ? { initialNote: formState.initialNote } : {}),
      });
      showToast({
        title: 'Customer added',
        description: res.duplicateWarning ? 'Flagged for potential duplicate review.' : undefined,
        variant: res.duplicateWarning ? 'warning' : 'success',
      });
      setCreateOpen(false);
      setFormState({
        name: '',
        primaryPhone: '',
        email: '',
        company: '',
        location: '',
        source: CUSTOMER_SOURCE.MANUAL,
        customerType: CUSTOMER_TYPE.BUSINESS,
        initialNote: '',
      });
      await loadCustomers();
    } catch (err) {
      showToast({ title: 'Failed', description: normalizeApiError(err).message, variant: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const openHistory = async (cust: Customer) => {
    setDetailOpen(true);
    setDetailTab('overview');
    try {
      const data = await customerService.getHistory(cust._id);
      setDetailData(data as typeof detailData);
    } catch (err) {
      showToast({ title: 'Could not load customer history', description: normalizeApiError(err).message, variant: 'error' });
    }
  };

  const handleAddNote = async () => {
    if (!detailData || !noteInput.trim()) return;
    try {
      await customerService.addNote(detailData.customer._id, noteInput.trim());
      setNoteInput('');
      await openHistory(detailData.customer);
      showToast({ title: 'Note saved', variant: 'success' });
    } catch (err) {
      showToast({ title: 'Failed', description: normalizeApiError(err).message, variant: 'error' });
    }
  };

  const handleCsvExport = async () => {
    try {
      const csv = await customerService.exportCsv({ ...(statusFilter ? { status: statusFilter } : {}) });
      downloadCsvBlob(csv, `customers-${new Date().toISOString().slice(0, 10)}.csv`);
      showToast({ title: 'Customer CSV exported', variant: 'success' });
    } catch (err) {
      showToast({ title: 'Export failed', description: normalizeApiError(err).message, variant: 'error' });
    }
  };

  const handleCsvImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await customerService.importCsv(file);
      showToast({
        title: 'CSV Import complete',
        description: `Imported ${String(res.importedCount ?? 0)} rows.`,
        variant: 'success',
      });
      await loadCustomers();
    } catch (err) {
      showToast({ title: 'Import failed', description: normalizeApiError(err).message, variant: 'error' });
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-5">
      {error && <ErrorBanner message={error} onRetry={loadCustomers} />}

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
                placeholder="Search name, phone, company..."
                className="h-10 w-full rounded-xl border border-white/10 bg-[#0B100E] pl-9 pr-3 text-sm text-[#F5F8F6] focus:border-[#00C878] focus:outline-none"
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
                options={Object.values(CUSTOMER_STATUS).map((s) => ({ label: s, value: s }))}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {canMgmtCsv && (
              <>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-[#151E19] px-3.5 py-2 text-xs font-medium text-[#F5F8F6] hover:bg-[#1B2721]">
                  <FileUp className="h-3.5 w-3.5 text-[#20E58B]" />
                  Import CSV
                  <input type="file" accept=".csv,text/csv" className="hidden" onChange={handleCsvImport} />
                </label>
                <Button variant="secondary" size="sm" onClick={handleCsvExport} leftIcon={<Download className="h-3.5 w-3.5" />}>
                  Export CSV
                </Button>
              </>
            )}
            <Button onClick={() => setCreateOpen(true)} leftIcon={<Plus className="h-4 w-4" />}>
              Add Customer
            </Button>
          </div>
        </div>

        <DataTable
          data={customers}
          loading={loading}
          rowKey={(c) => c._id}
          onRowClick={openHistory}
          emptyState={
            <EmptyState
              icon={<Users className="h-5 w-5" />}
              title="No customers yet"
              description="Add a customer record or import a CSV batch to start tracking leads and calls."
              action={<Button onClick={() => setCreateOpen(true)}>Add Customer</Button>}
            />
          }
          columns={[
            {
              key: 'name',
              header: 'Customer',
              render: (c) => (
                <div>
                  <p className="font-semibold text-[#F5F8F6]">{c.name}</p>
                  <p className="text-xs text-[#9BAAA2]">
                    {c.customerCode} {c.company ? `• ${c.company}` : ''}
                  </p>
                </div>
              ),
            },
            {
              key: 'phone',
              header: 'Contact',
              render: (c) => (
                <div className="text-xs">
                  <p className="font-mono">{c.primaryPhone}</p>
                  <p className="text-[#9BAAA2]">{c.email || '—'}</p>
                </div>
              ),
            },
            {
              key: 'type',
              header: 'Source & Type',
              render: (c) => (
                <span className="text-xs text-[#9BAAA2]">
                  {c.customerType} • {c.source}
                </span>
              ),
            },
            {
              key: 'assigned',
              header: 'Assigned To',
              render: (c) => (
                <span className="text-xs text-[#9BAAA2]">
                  {typeof c.assignedTo === 'object' && c.assignedTo ? c.assignedTo.fullName : 'Unassigned'}
                </span>
              ),
            },
            {
              key: 'status',
              header: 'Status',
              render: (c) => <Badge variant={getStatusVariant(c.status)}>{c.status}</Badge>,
            },
          ]}
        />
        <Pagination meta={meta} onPageChange={setPage} />
      </Card>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Customer">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Full Name"
              required
              value={formState.name}
              onChange={(e) => setFormState((s) => ({ ...s, name: e.target.value }))}
            />
            <Input
              label="Primary Phone"
              required
              placeholder="+919845011223"
              value={formState.primaryPhone}
              onChange={(e) => setFormState((s) => ({ ...s, primaryPhone: e.target.value }))}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Email (Optional)"
              type="email"
              value={formState.email}
              onChange={(e) => setFormState((s) => ({ ...s, email: e.target.value }))}
            />
            <Input
              label="Company (Optional)"
              value={formState.company}
              onChange={(e) => setFormState((s) => ({ ...s, company: e.target.value }))}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Customer Type"
              value={formState.customerType}
              onChange={(e) => setFormState((s) => ({ ...s, customerType: e.target.value }))}
              options={Object.values(CUSTOMER_TYPE).map((t) => ({ label: t, value: t }))}
            />
            <Select
              label="Source"
              value={formState.source}
              onChange={(e) => setFormState((s) => ({ ...s, source: e.target.value }))}
              options={Object.values(CUSTOMER_SOURCE).map((s) => ({ label: s, value: s }))}
            />
          </div>
          <Input
            label="Location / City (Optional)"
            value={formState.location}
            onChange={(e) => setFormState((s) => ({ ...s, location: e.target.value }))}
          />
          <Input
            label="Initial Note (Optional)"
            value={formState.initialNote}
            onChange={(e) => setFormState((s) => ({ ...s, initialNote: e.target.value }))}
          />
          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Save Customer
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        title={detailData ? `${detailData.customer.name} (${detailData.customer.customerCode})` : 'Customer Details'}
        maxWidthClass="max-w-3xl"
      >
        {detailData ? (
          <div className="space-y-5">
            <div className="flex flex-wrap gap-1.5 border-b border-white/[0.08] pb-3">
              {(['overview', 'leads', 'calls', 'followups', 'timeline'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setDetailTab(tab)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                    detailTab === tab
                      ? 'bg-[#00C878]/15 text-[#20E58B]'
                      : 'text-[#9BAAA2] hover:bg-white/5 hover:text-[#F5F8F6]'
                  }`}
                >
                  {tab === 'timeline' ? 'Activity History' : tab}
                </button>
              ))}
            </div>

            {detailTab === 'overview' && (
              <div className="space-y-4 text-xs">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl bg-[#0B100E] p-3.5">
                    <p className="text-[#9BAAA2]">Phone</p>
                    <p className="mt-1 font-mono text-sm text-[#F5F8F6]">{detailData.customer.primaryPhone}</p>
                  </div>
                  <div className="rounded-xl bg-[#0B100E] p-3.5">
                    <p className="text-[#9BAAA2]">Company / Location</p>
                    <p className="mt-1 text-sm text-[#F5F8F6]">
                      {detailData.customer.company || '—'} • {detailData.customer.location || '—'}
                    </p>
                  </div>
                </div>
                <div className="space-y-2">
                  <p className="font-semibold text-[#F5F8F6]">Notes</p>
                  <div className="flex gap-2">
                    <input
                      value={noteInput}
                      onChange={(e) => setNoteInput(e.target.value)}
                      placeholder="Add customer note..."
                      className="h-9 flex-1 rounded-xl border border-white/10 bg-[#0B100E] px-3 text-xs text-[#F5F8F6] focus:border-[#00C878] focus:outline-none"
                    />
                    <Button size="sm" onClick={handleAddNote}>Add Note</Button>
                  </div>
                  {(detailData.customer.notes || []).map((n, idx) => (
                    <div key={idx} className="rounded-xl bg-[#0B100E] p-3">
                      <p className="text-[#F5F8F6]">{n.content}</p>
                      <p className="mt-1 text-[10px] text-[#9BAAA2]">{formatDateTime(n.createdAt)}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {detailTab === 'leads' && (
              <div className="space-y-2 text-xs">
                {detailData.leads.length === 0 ? (
                  <p className="text-[#9BAAA2]">No associated leads.</p>
                ) : (
                  detailData.leads.map((l) => (
                    <div key={String(l._id)} className="flex items-center justify-between rounded-xl bg-[#0B100E] p-3">
                      <span className="font-medium text-[#F5F8F6]">{String(l.title)}</span>
                      <Badge variant={getStatusVariant(String(l.status))}>{String(l.status)}</Badge>
                    </div>
                  ))
                )}
              </div>
            )}

            {detailTab === 'calls' && (
              <div className="space-y-2 text-xs">
                {detailData.calls.length === 0 ? (
                  <p className="text-[#9BAAA2]">No calls logged for this customer.</p>
                ) : (
                  detailData.calls.map((c) => (
                    <div key={String(c._id)} className="flex items-center justify-between rounded-xl bg-[#0B100E] p-3">
                      <div>
                        <p className="font-semibold">{String(c.callCode)}</p>
                        <p className="text-[#9BAAA2]">{formatDateTime(String(c.createdAt))}</p>
                      </div>
                      <Badge variant={getStatusVariant(String(c.status))}>{String(c.status)}</Badge>
                    </div>
                  ))
                )}
              </div>
            )}

            {detailTab === 'followups' && (
              <div className="space-y-2 text-xs">
                {detailData.followUps.length === 0 ? (
                  <p className="text-[#9BAAA2]">No follow-up history.</p>
                ) : (
                  detailData.followUps.map((f) => (
                    <div key={String(f._id)} className="flex items-center justify-between rounded-xl bg-[#0B100E] p-3">
                      <span>{String(f.notes || 'Scheduled Follow-up')}</span>
                      <Badge variant={getStatusVariant(String(f.status))}>{String(f.status)}</Badge>
                    </div>
                  ))
                )}
              </div>
            )}

            {detailTab === 'timeline' && (
              <div className="space-y-2 text-xs">
                {(detailData.customer.timeline || []).length === 0 ? (
                  <p className="text-[#9BAAA2]">No timeline events recorded.</p>
                ) : (
                  (detailData.customer.timeline || []).map((ev, i) => (
                    <div key={i} className="rounded-xl bg-[#0B100E] p-3">
                      <span className="font-mono text-[10px] text-[#20E58B]">{ev.type}</span>
                      <p className="mt-0.5 text-[#F5F8F6]">{ev.summary}</p>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        ) : (
          <p className="text-xs text-[#9BAAA2]">Loading customer history...</p>
        )}
      </Modal>
    </div>
  );
};
