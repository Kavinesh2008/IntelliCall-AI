import React, { useCallback, useEffect, useState } from 'react';
import {
  FileUp,
  GitBranch,
  History,
  LayoutGrid,
  List,
  PhoneCall,
  Plus,
  Search,
  Shuffle,
  Sparkles,
} from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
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
import {
  DISTRIBUTION_STRATEGY,
  LEAD_PRIORITY,
  LEAD_STATUS,
  ROLES,
} from '../../constants/enums';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { normalizeApiError } from '../../services/api/error';
import { customerService } from '../../services/customers/customerService';
import { leadService } from '../../services/leads/leadService';
import type { Customer, Lead, PaginationMeta } from '../../types/api';
import { formatCurrencyINR, formatDateTime, getId } from '../../utils/format';

type QuickTab = 'ALL' | 'MY' | 'UNASSIGNED' | 'FOLLOW_UP' | 'CONVERTED' | 'LOST';

export const LeadsPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const canAssign = [
    ROLES.SUPER_ADMIN,
    ROLES.BRANCH_ADMIN,
    ROLES.BRANCH_MANAGER,
    ROLES.TEAM_LEADER,
  ].includes(user?.role as typeof ROLES.SUPER_ADMIN);
  const isSelfScopedRole = user?.role === ROLES.TELECALLER || user?.role === ROLES.EMPLOYEE;

  const [leads, setLeads] = useState<Lead[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [quickTab, setQuickTab] = useState<QuickTab>(
    user?.role === ROLES.TELECALLER || user?.role === ROLES.EMPLOYEE ? 'MY' : 'ALL'
  );
  const [importPreviewFile, setImportPreviewFile] = useState<File | null>(null);
  const [importPreviewData, setImportPreviewData] = useState<Record<string, unknown> | null>(null);
  const [importingFile, setImportingFile] = useState(false);
  const [viewMode, setViewMode] = useState<'table' | 'board'>('table');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formState, setFormState] = useState({
    customerId: '',
    title: '',
    source: 'MANUAL',
    priority: LEAD_PRIORITY.MEDIUM as string,
    expectedValue: '',
    preferredLanguage: '',
    initialNote: '',
  });

  // Lead detail & status/note modal
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [timelineData, setTimelineData] = useState<Record<string, unknown> | null>(null);
  const [noteInput, setNoteInput] = useState('');
  const [statusReason, setStatusReason] = useState('');
  const [nextStatus, setNextStatus] = useState<string>(LEAD_STATUS.CONTACTED);

  // Assignment modal
  const [assignLead, setAssignLead] = useState<Lead | null>(null);
  const [eligibleCandidates, setEligibleCandidates] = useState<Array<Record<string, unknown>>>([]);
  const [assignStrategy, setAssignStrategy] = useState<string>(DISTRIBUTION_STRATEGY.LEAST_ACTIVE);
  const [manualAssigneeId, setManualAssigneeId] = useState('');
  const [assignReason, setAssignReason] = useState('');
  const [assigning, setAssigning] = useState(false);

  const loadLeads = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const statusMap: Partial<Record<QuickTab, string>> = {
        FOLLOW_UP: LEAD_STATUS.FOLLOW_UP,
        CONVERTED: LEAD_STATUS.CONVERTED,
        LOST: LEAD_STATUS.LOST,
      };
      const res = await leadService.list({
        page,
        limit: viewMode === 'board' ? 50 : 10,
        ...(search ? { search } : {}),
        ...(priorityFilter ? { priority: priorityFilter } : {}),
        ...(statusMap[quickTab] ? { status: statusMap[quickTab] } : {}),
        ...(quickTab === 'MY' && user ? { assignedTo: getId(user) } : {}),
      });
      const list =
        quickTab === 'UNASSIGNED'
          ? res.leads.filter((l) => !l.assignedTo)
          : res.leads;
      setLeads(list);
      setMeta(res.meta);
    } catch (err) {
      setError(normalizeApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [page, viewMode, search, priorityFilter, quickTab, user]);

  useEffect(() => {
    void loadLeads();
  }, [loadLeads]);

  useEffect(() => {
    const loadCustomers = async () => {
      try {
        const res = await customerService.list({ limit: 100 });
        setCustomers(res.customers);
      } catch {
        // Ignore non-blocking preload error
      }
    };
    void loadCustomers();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await leadService.create({
        customerId: formState.customerId,
        title: formState.title,
        source: formState.source,
        priority: formState.priority,
        ...(formState.expectedValue ? { expectedValue: Number(formState.expectedValue) } : {}),
        ...(formState.preferredLanguage
          ? { preferredLanguage: formState.preferredLanguage.toUpperCase() }
          : {}),
        ...(formState.initialNote ? { initialNote: formState.initialNote } : {}),
      });
      showToast({ title: 'Lead created', variant: 'success' });
      setCreateOpen(false);
      setFormState({
        customerId: '',
        title: '',
        source: 'MANUAL',
        priority: LEAD_PRIORITY.MEDIUM,
        expectedValue: '',
        preferredLanguage: '',
        initialNote: '',
      });
      await loadLeads();
    } catch (err) {
      showToast({ title: 'Failed', description: normalizeApiError(err).message, variant: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const openLeadDetail = async (lead: Lead) => {
    setSelectedLead(lead);
    setNextStatus(lead.status);
    setStatusReason('');
    try {
      const tl = await leadService.getTimeline(lead._id);
      setTimelineData(tl);
    } catch (err) {
      showToast({ title: 'Timeline error', description: normalizeApiError(err).message, variant: 'error' });
    }
  };

  const handleStatusUpdate = async () => {
    if (!selectedLead) return;
    try {
      const updated = await leadService.changeStatus(selectedLead._id, {
        status: nextStatus,
        ...(statusReason ? { reason: statusReason } : {}),
      });
      showToast({ title: `Lead updated to ${nextStatus}`, variant: 'success' });
      setSelectedLead(updated);
      await loadLeads();
      const tl = await leadService.getTimeline(updated._id);
      setTimelineData(tl);
    } catch (err) {
      showToast({ title: 'Status update failed', description: normalizeApiError(err).message, variant: 'error' });
    }
  };

  const handleAddNote = async () => {
    if (!selectedLead || !noteInput.trim()) return;
    try {
      await leadService.addNote(selectedLead._id, noteInput.trim());
      setNoteInput('');
      const tl = await leadService.getTimeline(selectedLead._id);
      setTimelineData(tl);
      showToast({ title: 'Lead note added', variant: 'success' });
    } catch (err) {
      showToast({ title: 'Failed', description: normalizeApiError(err).message, variant: 'error' });
    }
  };

  const openAssignModal = async (lead: Lead) => {
    setAssignLead(lead);
    setManualAssigneeId('');
    setAssignReason('');
    try {
      const res = await leadService.previewEligibility({
        strategy: assignStrategy,
        ...(lead.branchId ? { branchId: lead.branchId } : {}),
      });
      setEligibleCandidates(
        Array.isArray(res.candidates) ? (res.candidates as Array<Record<string, unknown>>) : []
      );
    } catch (err) {
      showToast({ title: 'Eligibility lookup failed', description: normalizeApiError(err).message, variant: 'error' });
    }
  };

  const handleAutoAssign = async () => {
    if (!assignLead) return;
    setAssigning(true);
    try {
      const res = await leadService.autoAssign({
        leadId: assignLead._id,
        strategy: assignStrategy,
        ...(assignReason ? { reason: assignReason } : {}),
      });
      showToast({
        title: 'Lead auto-assigned',
        description: `Strategy: ${assignStrategy}`,
        variant: 'success',
      });
      setAssignLead(null);
      await loadLeads();
      return res;
    } catch (err) {
      showToast({ title: 'Auto-assign failed', description: normalizeApiError(err).message, variant: 'error' });
    } finally {
      setAssigning(false);
    }
  };

  const handleManualAssign = async () => {
    if (!assignLead || !manualAssigneeId) return;
    setAssigning(true);
    try {
      await leadService.manualAssign({
        leadId: assignLead._id,
        assignedTo: manualAssigneeId,
        ...(assignReason ? { reason: assignReason } : {}),
      });
      showToast({ title: 'Lead manually assigned', variant: 'success' });
      setAssignLead(null);
      await loadLeads();
    } catch (err) {
      showToast({ title: 'Assignment failed', description: normalizeApiError(err).message, variant: 'error' });
    } finally {
      setAssigning(false);
    }
  };

  const handleRebalance = async () => {
    try {
      const res = await leadService.rebalance({ strategy: DISTRIBUTION_STRATEGY.LEAST_ACTIVE });
      showToast({
        title: 'Lead rebalancing completed',
        description: `Assigned ${String(res.assignedCount ?? 0)} unassigned lead(s).`,
        variant: 'success',
      });
      await loadLeads();
    } catch (err) {
      showToast({ title: 'Rebalance failed', description: normalizeApiError(err).message, variant: 'error' });
    }
  };

  const handleCsvImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const preview = await leadService.previewImport(file);
      setImportPreviewFile(file);
      setImportPreviewData(preview);
    } catch (err) {
      showToast({ title: 'Spreadsheet preview failed', description: normalizeApiError(err).message, variant: 'error' });
    } finally {
      e.target.value = '';
    }
  };

  const confirmSpreadsheetImport = async () => {
    if (!importPreviewFile) return;
    setImportingFile(true);
    try {
      const res = await leadService.importCsv(importPreviewFile);
      showToast({
        title: 'Leads spreadsheet imported',
        description: `Imported ${String(res.importedCount ?? 0)} lead(s); ${String(res.failedCount ?? 0)} skipped.`,
        variant: 'success',
      });
      setImportPreviewFile(null);
      setImportPreviewData(null);
      await loadLeads();
    } catch (err) {
      showToast({ title: 'Import failed', description: normalizeApiError(err).message, variant: 'error' });
    } finally {
      setImportingFile(false);
    }
  };

  const tabs: Array<{ id: QuickTab; label: string; hideForTelecaller?: boolean }> = [
    { id: 'ALL', label: 'All Leads', hideForTelecaller: true },
    { id: 'MY', label: 'My Leads' },
    { id: 'UNASSIGNED', label: 'Unassigned Leads', hideForTelecaller: true },
    { id: 'FOLLOW_UP', label: 'Follow-up Required' },
    { id: 'CONVERTED', label: 'Converted Leads' },
    { id: 'LOST', label: 'Lost Leads' },
  ];

  const boardColumns = [
    LEAD_STATUS.NEW,
    LEAD_STATUS.ASSIGNED,
    LEAD_STATUS.CONTACTED,
    LEAD_STATUS.INTERESTED,
    LEAD_STATUS.QUALIFIED,
    LEAD_STATUS.FOLLOW_UP,
    LEAD_STATUS.CONVERTED,
  ];

  return (
    <div className="space-y-5">
      {error && <ErrorBanner message={error} onRetry={loadLeads} />}

      <Card>
        {/* Quick Filter Tabs */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-700/60/20 pb-3.5">
          <div className="flex flex-wrap gap-1.5">
            {tabs
              .filter((t) => !(isSelfScopedRole && t.hideForTelecaller))
              .map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setPage(1);
                    setQuickTab(t.id);
                  }}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    quickTab === t.id
                      ? 'bg-[#00C878]/15 text-[#38BDF8] border border-[#00C878]/35'
                      : 'text-[#A5B4C8] hover:bg-white/5 hover:text-[#F8FAFC]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
          </div>

          <div className="flex items-center gap-1.5 rounded-xl border border-slate-700/60/20 neu-inset p-1">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs ${
                viewMode === 'table' ? 'bg-[#3B6FF5] text-white text-[#38BDF8]' : 'text-[#A5B4C8]'
              }`}
            >
              <List className="h-3.5 w-3.5" /> Table
            </button>
            <button
              type="button"
              onClick={() => setViewMode('board')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs ${
                viewMode === 'board' ? 'bg-[#3B6FF5] text-white text-[#38BDF8]' : 'text-[#A5B4C8]'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" /> Pipeline
            </button>
          </div>
        </div>

        {/* Search & Action Toolbar */}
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
                placeholder="Search title, code, or category..."
                className="h-10 w-full rounded-xl border border-slate-700/60/20 neu-inset pl-9 pr-3 text-sm text-[#F8FAFC] focus:border-[#3B6FF5] focus:outline-none"
              />
            </div>
            <div className="w-40">
              <Select
                value={priorityFilter}
                onChange={(e) => {
                  setPage(1);
                  setPriorityFilter(e.target.value);
                }}
                placeholder="All Priorities"
                options={Object.values(LEAD_PRIORITY).map((p) => ({ label: p, value: p }))}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {canAssign && (
              <>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={handleRebalance}
                  leftIcon={<Shuffle className="h-3.5 w-3.5 text-[#38BDF8]" />}
                >
                  Rebalance Queue
                </Button>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-700/60/20 bg-[#3B6FF5] text-white px-3 py-2 text-xs font-medium text-[#F8FAFC] hover:bg-[#1B2721]">
                  <FileUp className="h-3.5 w-3.5 text-[#38BDF8]" />
                  Import Excel / CSV
                  <input type="file" accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel" className="hidden" onChange={handleCsvImport} />
                </label>
              </>
            )}
            <Button onClick={() => setCreateOpen(true)} leftIcon={<Plus className="h-4 w-4" />}>
              New Lead
            </Button>
          </div>
        </div>

        {viewMode === 'table' ? (
          <>
            <DataTable
              data={leads}
              loading={loading}
              rowKey={(l) => l._id}
              emptyState={
                <EmptyState
                  icon={<GitBranch className="h-5 w-5" />}
                  title="No leads match your filters"
                  description="Create a new lead linked to a customer or adjust your queue filter."
                  action={<Button onClick={() => setCreateOpen(true)}>Create Lead</Button>}
                />
              }
              columns={[
                {
                  key: 'lead',
                  header: 'Lead & Customer',
                  render: (l) => (
                    <div>
                      <p className="font-semibold text-[#F8FAFC]">{l.title}</p>
                      <p className="text-xs text-[#A5B4C8]">
                        {l.leadCode} •{' '}
                        {typeof l.customerId === 'object' && l.customerId
                          ? `${l.customerId.name} (${l.customerId.primaryPhone})`
                          : 'Customer'}
                      </p>
                    </div>
                  ),
                },
                {
                  key: 'priority',
                  header: 'Priority & Value',
                  render: (l) => (
                    <div className="space-y-1">
                      <Badge variant={getStatusVariant(l.priority)}>{l.priority}</Badge>
                      <p className="text-xs text-[#A5B4C8]">{formatCurrencyINR(l.expectedValue)}</p>
                    </div>
                  ),
                },
                {
                  key: 'assignee',
                  header: 'Owner',
                  render: (l) => (
                    <span className="text-xs text-[#A5B4C8]">
                      {typeof l.assignedTo === 'object' && l.assignedTo
                        ? l.assignedTo.fullName
                        : 'Unassigned'}
                    </span>
                  ),
                },
                {
                  key: 'status',
                  header: 'Status',
                  render: (l) => <Badge variant={getStatusVariant(l.status)}>{l.status}</Badge>,
                },
                {
                  key: 'actions',
                  header: 'Actions',
                  className: 'text-right',
                  render: (l) => (
                    <div className="flex justify-end gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => navigate(`/calls?leadId=${l._id}`)}
                        leftIcon={<PhoneCall className="h-3 w-3" />}
                      >
                        Call
                      </Button>
                      {canAssign && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => openAssignModal(l)}
                          leftIcon={<Sparkles className="h-3 w-3 text-[#38BDF8]" />}
                        >
                          Assign
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => openLeadDetail(l)}
                        leftIcon={<History className="h-3.5 w-3.5" />}
                      >
                        Manage
                      </Button>
                    </div>
                  ),
                },
              ]}
            />
            <Pagination meta={meta} onPageChange={setPage} />
          </>
        ) : (
          <div className="grid gap-4 overflow-x-auto pb-2 md:grid-cols-3 lg:grid-cols-6">
            {boardColumns.map((colStatus) => {
              const items = leads.filter((l) => l.status === colStatus);
              return (
                <div
                  key={colStatus}
                  className="min-w-[210px] rounded-xl border border-slate-700/60/20 neu-inset p-3"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#F8FAFC]">{colStatus}</span>
                    <Badge variant="neutral">{items.length}</Badge>
                  </div>
                  <div className="space-y-2.5">
                    {items.map((l) => (
                      <div
                        key={l._id}
                        onClick={() => openLeadDetail(l)}
                        className="cursor-pointer rounded-xl border border-slate-700/60/20 bg-[#101714] p-3 transition hover:border-[#00C878]/40"
                      >
                        <p className="line-clamp-2 text-xs font-semibold text-[#F8FAFC]">{l.title}</p>
                        <p className="mt-1 text-xs text-[#A5B4C8]">
                          {typeof l.customerId === 'object' && l.customerId ? l.customerId.name : l.leadCode}
                        </p>
                        <div className="mt-2 flex items-center justify-between">
                          <Badge variant={getStatusVariant(l.priority)}>{l.priority}</Badge>
                          <span className="text-xs text-[#38BDF8]">
                            {formatCurrencyINR(l.expectedValue)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Create Lead Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create New Lead">
        <form onSubmit={handleCreate} className="space-y-4">
          <Select
            label="Customer"
            required
            value={formState.customerId}
            onChange={(e) => setFormState((s) => ({ ...s, customerId: e.target.value }))}
            placeholder="Select Customer..."
            options={customers.map((c) => ({
              label: `${c.name} (${c.primaryPhone})`,
              value: c._id,
            }))}
          />
          <Input
            label="Lead Title"
            required
            placeholder="Enterprise CRM 50-Seat Evaluation"
            value={formState.title}
            onChange={(e) => setFormState((s) => ({ ...s, title: e.target.value }))}
          />
          <div className="grid gap-4 sm:grid-cols-3">
            <Select
              label="Priority"
              value={formState.priority}
              onChange={(e) => setFormState((s) => ({ ...s, priority: e.target.value }))}
              options={Object.values(LEAD_PRIORITY).map((p) => ({ label: p, value: p }))}
            />
            <Select
              label="Source"
              value={formState.source}
              onChange={(e) => setFormState((s) => ({ ...s, source: e.target.value }))}
              options={['MANUAL', 'WEBSITE', 'REFERRAL', 'CAMPAIGN', 'COLD_CALL'].map((s) => ({
                label: s,
                value: s,
              }))}
            />
            <Input
              label="Expected Value"
              type="number"
              min={0}
              value={formState.expectedValue}
              onChange={(e) => setFormState((s) => ({ ...s, expectedValue: e.target.value }))}
            />
          </div>
          <Input
            label="Preferred Language (Optional)"
            placeholder="ENGLISH"
            value={formState.preferredLanguage}
            onChange={(e) => setFormState((s) => ({ ...s, preferredLanguage: e.target.value }))}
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
              Create Lead
            </Button>
          </div>
        </form>
      </Modal>

      {/* Lead Status & Timeline Modal */}
      <Modal
        open={Boolean(selectedLead)}
        onClose={() => setSelectedLead(null)}
        title={selectedLead ? `${selectedLead.title} (${selectedLead.leadCode})` : 'Lead Details'}
        maxWidthClass="max-w-2xl"
      >
        {selectedLead && (
          <div className="space-y-5 text-xs">
            <div className="grid gap-3 rounded-xl border border-slate-700/60/20 neu-inset p-4 sm:grid-cols-3">
              <div>
                <p className="text-[#A5B4C8]">Next Lead Status</p>
                <div className="mt-1.5">
                  <Select
                    value={nextStatus}
                    onChange={(e) => setNextStatus(e.target.value)}
                    options={Object.values(LEAD_STATUS).map((s) => ({ label: s, value: s }))}
                  />
                </div>
              </div>
              <div>
                <p className="text-[#A5B4C8]">Reason (Optional)</p>
                <div className="mt-1.5">
                  <Input
                    placeholder="Reason for change"
                    value={statusReason}
                    onChange={(e) => setStatusReason(e.target.value)}
                  />
                </div>
              </div>
              <div className="flex items-end">
                <Button className="w-full" onClick={handleStatusUpdate}>
                  Update Status
                </Button>
              </div>
            </div>

            <div>
              <p className="mb-2 font-semibold text-[#F8FAFC]">Add Note</p>
              <div className="flex gap-2">
                <input
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="Record interaction note..."
                  className="h-9 flex-1 rounded-xl border border-slate-700/60/20 neu-inset px-3 text-xs text-[#F8FAFC] focus:border-[#3B6FF5] focus:outline-none"
                />
                <Button size="sm" onClick={handleAddNote}>Save Note</Button>
              </div>
            </div>

            <div>
              <p className="mb-2 font-semibold text-[#F8FAFC]">Activity Timeline</p>
              <div className="max-h-60 space-y-2 overflow-y-auto">
                {Array.isArray(timelineData?.timeline) && timelineData.timeline.length > 0 ? (
                  (timelineData.timeline as Array<Record<string, unknown>>).map((ev, i) => (
                    <div key={i} className="rounded-xl neu-inset p-3">
                      <span className="font-mono text-xs text-[#38BDF8]">{String(ev.type)}</span>
                      <p className="mt-0.5 text-[#F8FAFC]">{String(ev.summary)}</p>
                      <p className="mt-1 text-xs text-[#A5B4C8]">{formatDateTime(String(ev.createdAt))}</p>
                    </div>
                  ))
                ) : (
                  <p className="text-[#A5B4C8]">No activity entries recorded yet.</p>
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Intelligent Lead Assignment Modal */}
      <Modal
        open={Boolean(assignLead)}
        onClose={() => setAssignLead(null)}
        title={assignLead ? `Assign Lead • ${assignLead.leadCode}` : 'Lead Assignment'}
        description="Allocation decisions are executed and persisted atomically on the backend."
      >
        {assignLead && (
          <div className="space-y-5 text-xs">
            <div className="rounded-xl border border-[#00C878]/30 bg-[#00C878]/10 p-4">
              <p className="font-semibold text-[#38BDF8]">Rule-Based Auto Distribution</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <Select
                  label="Strategy"
                  value={assignStrategy}
                  onChange={(e) => setAssignStrategy(e.target.value)}
                  options={Object.values(DISTRIBUTION_STRATEGY).map((s) => ({ label: s, value: s }))}
                />
                <Input
                  label="Reason (Optional)"
                  value={assignReason}
                  onChange={(e) => setAssignReason(e.target.value)}
                />
              </div>
              <Button className="mt-3 w-full" onClick={handleAutoAssign} loading={assigning}>
                Run Backend Auto-Assign
              </Button>
            </div>

            <div className="space-y-3 border-t border-slate-700/60/20 pt-4">
              <p className="font-semibold text-[#F8FAFC]">Manual Assignment (Eligible Employees)</p>
              <Select
                value={manualAssigneeId}
                onChange={(e) => setManualAssigneeId(e.target.value)}
                placeholder="Choose eligible employee..."
                options={eligibleCandidates.map((c) => ({
                  label: `${String(c.fullName)} (${String(c.activeLeadCount ?? 0)}/${String(c.maxLeadCapacity ?? 50)} leads)`,
                  value: String(c.employeeId || c.id || c._id),
                }))}
              />
              <Button
                variant="secondary"
                className="w-full"
                disabled={!manualAssigneeId}
                loading={assigning}
                onClick={handleManualAssign}
              >
                Assign Manually
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(importPreviewData)}
        onClose={() => {
          setImportPreviewData(null);
          setImportPreviewFile(null);
        }}
        title="Spreadsheet Import Preview (.csv / .xlsx)"
        maxWidthClass="max-w-3xl"
      >
        {importPreviewData && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-700/60/20 neu-inset p-3">
              <span>Total rows: <strong className="text-[#F8FAFC]">{String(importPreviewData.totalRows ?? 0)}</strong></span>
              <span className="text-[#38BDF8]">Valid: <strong>{String(importPreviewData.validRowsCount ?? 0)}</strong></span>
              <span className="text-amber-800">Invalid: <strong>{String(importPreviewData.invalidRowsCount ?? 0)}</strong></span>
            </div>
            <div className="max-h-72 overflow-auto rounded-xl border border-slate-700/60/20">
              <table className="w-full text-left text-xs">
                <thead className="neu-inset text-[#A5B4C8]">
                  <tr>
                    <th className="px-3 py-2">Row</th>
                    <th className="px-3 py-2">Title</th>
                    <th className="px-3 py-2">Customer</th>
                    <th className="px-3 py-2">Phone</th>
                    <th className="px-3 py-2">Validation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {(Array.isArray(importPreviewData.preview) ? importPreviewData.preview : []).map(
                    (row: Record<string, unknown>, idx: number) => (
                      <tr key={idx}>
                        <td className="px-3 py-2 font-mono">{String(row.rowNumber)}</td>
                        <td className="px-3 py-2 text-[#F8FAFC]">{String(row.title || '—')}</td>
                        <td className="px-3 py-2">{String(row.customerName || '—')}</td>
                        <td className="px-3 py-2 font-mono">{String(row.phone || '—')}</td>
                        <td className="px-3 py-2">
                          {row.valid ? (
                            <Badge variant="emerald">Valid</Badge>
                          ) : (
                            <span className="text-rose-700">
                              {Array.isArray(row.issues) ? row.issues.join(', ') : 'Invalid'}
                            </span>
                          )}
                        </td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="secondary"
                onClick={() => {
                  setImportPreviewData(null);
                  setImportPreviewFile(null);
                }}
              >
                Cancel
              </Button>
              <Button onClick={confirmSpreadsheetImport} loading={importingFile}>
                Confirm &amp; Import {String(importPreviewData.validRowsCount ?? 0)} Leads
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
