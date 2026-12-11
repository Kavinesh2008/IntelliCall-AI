import React, { useCallback, useEffect, useState } from 'react';
import { CalendarClock, CheckCircle2, Clock, List, Plus } from 'lucide-react';
import { Badge, getStatusVariant } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { CalendarView } from '../../components/common/CalendarView';
import { Card } from '../../components/common/Card';
import { DataTable } from '../../components/common/DataTable';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { Input } from '../../components/common/Input';
import { Modal } from '../../components/common/Modal';
import { Pagination } from '../../components/common/Pagination';
import { Select } from '../../components/common/Select';
import { FOLLOWUP_PRIORITY, FOLLOWUP_STATUS, ROLES } from '../../constants/enums';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { normalizeApiError } from '../../services/api/error';
import { followupService } from '../../services/followups/followupService';
import { leadService } from '../../services/leads/leadService';
import type { FollowUpRecord, Lead, PaginationMeta } from '../../types/api';
import { formatDate, formatDateTime } from '../../utils/format';

type FuTab = 'ALL' | 'TODAY' | 'OVERDUE' | 'COMPLETED';

export const FollowUpsPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [followUps, setFollowUps] = useState<FollowUpRecord[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [page, setPage] = useState(1);
  const [tab, setTab] = useState<FuTab>('ALL');
  const [viewMode, setViewMode] = useState<'CALENDAR' | 'LIST'>('CALENDAR');
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [filterBySelectedDate, setFilterBySelectedDate] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formState, setFormState] = useState({
    leadId: '',
    scheduledAt: '',
    priority: FOLLOWUP_PRIORITY.MEDIUM as string,
    notes: '',
  });

  const [rescheduleTarget, setRescheduleTarget] = useState<FollowUpRecord | null>(null);
  const [rescheduleAt, setRescheduleAt] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [fuRes, leadRes] = await Promise.all([
        followupService.list({
          page,
          limit: 20,
          ...(tab === 'OVERDUE' ? { overdueOnly: 'true' } : {}),
          ...(tab === 'COMPLETED' ? { status: FOLLOWUP_STATUS.COMPLETED } : {}),
        }),
        leadService.list({ limit: 50 }),
      ]);
      const todayStr = new Date().toDateString();
      const filtered =
        tab === 'TODAY'
          ? fuRes.followUps.filter((f) => new Date(f.scheduledAt).toDateString() === todayStr)
          : fuRes.followUps;
      setFollowUps(filtered);
      setMeta(fuRes.meta);
      setLeads(leadRes.leads);
    } catch (err) {
      setError(normalizeApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [page, tab]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await followupService.create({
        leadId: formState.leadId,
        scheduledAt: new Date(formState.scheduledAt).toISOString(),
        priority: formState.priority,
        ...(formState.notes ? { notes: formState.notes } : {}),
      });
      showToast({ title: 'Follow-up scheduled', variant: 'success' });
      setCreateOpen(false);
      setFormState({ leadId: '', scheduledAt: '', priority: FOLLOWUP_PRIORITY.MEDIUM, notes: '' });
      await loadData();
    } catch (err) {
      showToast({ title: 'Scheduling failed', description: normalizeApiError(err).message, variant: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleComplete = async (fu: FollowUpRecord) => {
    try {
      await followupService.complete(fu._id, { completionNotes: 'Completed from workspace' });
      showToast({ title: 'Follow-up marked completed', variant: 'success' });
      await loadData();
    } catch (err) {
      showToast({ title: 'Failed', description: normalizeApiError(err).message, variant: 'error' });
    }
  };

  const handleReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleTarget || !rescheduleAt) return;
    try {
      await followupService.reschedule(rescheduleTarget._id, {
        scheduledAt: new Date(rescheduleAt).toISOString(),
      });
      showToast({ title: 'Follow-up rescheduled', variant: 'success' });
      setRescheduleTarget(null);
      await loadData();
    } catch (err) {
      showToast({ title: 'Failed', description: normalizeApiError(err).message, variant: 'error' });
    }
  };

  return (
    <div className="space-y-5">
      {error && <ErrorBanner message={error} onRetry={loadData} />}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl border border-[var(--ic-border)] bg-[var(--ic-surface)] p-1 text-xs">
            <button
              type="button"
              onClick={() => setViewMode('CALENDAR')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition ${
                viewMode === 'CALENDAR' ? 'bg-[#00C878]/20 text-[#20E58B]' : 'text-[var(--ic-muted)]'
              }`}
            >
              <CalendarClock className="h-3.5 w-3.5" /> Calendar
            </button>
            <button
              type="button"
              onClick={() => setViewMode('LIST')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition ${
                viewMode === 'LIST' ? 'bg-[#00C878]/20 text-[#20E58B]' : 'text-[var(--ic-muted)]'
              }`}
            >
              <List className="h-3.5 w-3.5" /> Table Only
            </button>
          </div>
          {filterBySelectedDate && (
            <Button size="sm" variant="secondary" onClick={() => setFilterBySelectedDate(false)}>
              Clear Date Filter ({formatDate(selectedDate.toISOString())})
            </Button>
          )}
        </div>
        <Button onClick={() => setCreateOpen(true)} leftIcon={<Plus className="h-4 w-4" />}>
          Schedule Follow-up
        </Button>
      </div>

      {viewMode === 'CALENDAR' && (
        <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-8">
            <CalendarView
              selectedDate={selectedDate}
              onSelectDate={(d) => {
                setSelectedDate(d);
                setFilterBySelectedDate(true);
              }}
              events={followUps.map((f) => ({
                id: f._id,
                title:
                  typeof f.customerId === 'object' && f.customerId
                    ? f.customerId.name
                    : typeof f.leadId === 'object' && f.leadId
                      ? f.leadId.title
                      : 'Follow-up',
                date: new Date(f.scheduledAt),
                status: f.status,
              }))}
              onEventClick={(id) => {
                const match = followUps.find((x) => x._id === id);
                if (match && match.status !== FOLLOWUP_STATUS.COMPLETED) {
                  setRescheduleTarget(match);
                  setRescheduleAt('');
                }
              }}
            />
          </div>

          {/* Right-Side Agenda Panel (Today, Upcoming, Overdue, Completed) */}
          <Card className="lg:col-span-4 space-y-4">
            <div className="border-b border-[#A9B7CA]/15 pb-3">
              <h3 className="font-display text-lg font-bold text-[#F4F7FC]">Follow-up Agenda</h3>
              <p className="text-xs text-[#A9B7CA]">
                {filterBySelectedDate
                  ? `Selected: ${formatDate(selectedDate.toISOString())}`
                  : 'Live summary from scheduled callbacks'}
              </p>
            </div>

            {(() => {
              const now = new Date();
              const todayKey = now.toDateString();
              const todayItems = followUps.filter(
                (f) => new Date(f.scheduledAt).toDateString() === todayKey && f.status !== FOLLOWUP_STATUS.COMPLETED
              );
              const overdueItems = followUps.filter(
                (f) =>
                  f.status === FOLLOWUP_STATUS.OVERDUE ||
                  (f.status === FOLLOWUP_STATUS.PENDING && new Date(f.scheduledAt) < now)
              );
              const upcomingItems = followUps.filter(
                (f) =>
                  f.status !== FOLLOWUP_STATUS.COMPLETED &&
                  new Date(f.scheduledAt) > now &&
                  new Date(f.scheduledAt).toDateString() !== todayKey
              );
              const completedItems = followUps.filter((f) => f.status === FOLLOWUP_STATUS.COMPLETED);

              const sections = [
                { label: "Today's Follow-ups", items: todayItems, badge: 'sky' as const },
                { label: 'Overdue Alerts', items: overdueItems, badge: 'rose' as const },
                { label: 'Upcoming Scheduled', items: upcomingItems, badge: 'violet' as const },
                { label: 'Recently Completed', items: completedItems, badge: 'emerald' as const },
              ];

              return (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-2.5 text-center">
                    <div className="neu-elevated rounded-2xl p-3">
                      <p className="font-display text-xl font-extrabold text-[#38BDF8]">{todayItems.length}</p>
                      <p className="text-[11px] font-medium text-[#A9B7CA]">Due Today</p>
                    </div>
                    <div className="neu-elevated rounded-2xl p-3">
                      <p className="font-display text-xl font-extrabold text-[#F16D7A]">{overdueItems.length}</p>
                      <p className="text-[11px] font-medium text-[#A9B7CA]">Overdue</p>
                    </div>
                  </div>

                  {sections.map((sec) => (
                    <div key={sec.label} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-bold text-[#A9B7CA]">
                        <span>{sec.label}</span>
                        <Badge variant={sec.badge}>{sec.items.length}</Badge>
                      </div>
                      {sec.items.slice(0, 2).map((item) => (
                        <div
                          key={item._id}
                          className="neu-inset flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs"
                        >
                          <span className="truncate font-semibold text-[#F4F7FC]">
                            {typeof item.customerId === 'object' && item.customerId
                              ? item.customerId.name
                              : typeof item.leadId === 'object' && item.leadId
                                ? item.leadId.title
                                : 'Follow-up'}
                          </span>
                          <span className="shrink-0 text-[11px] text-[#A9B7CA]">
                            {formatDateTime(item.scheduledAt)}
                          </span>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              );
            })()}
          </Card>
        </div>
      )}

      <Card>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {([
              { id: 'ALL', label: 'All Scheduled' },
              { id: 'TODAY', label: "Today's Follow-ups" },
              { id: 'OVERDUE', label: 'Overdue' },
              { id: 'COMPLETED', label: 'Completed' },
            ] as const).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setPage(1);
                  setFilterBySelectedDate(false);
                  setTab(t.id);
                }}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  tab === t.id
                    ? 'border border-[#00C878]/35 bg-[#00C878]/15 text-[#20E58B]'
                    : 'text-[var(--ic-muted)] hover:bg-white/5 hover:text-[var(--ic-text)]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <DataTable
          data={
            filterBySelectedDate
              ? followUps.filter(
                  (f) => new Date(f.scheduledAt).toDateString() === selectedDate.toDateString()
                )
              : followUps
          }
          loading={loading}
          rowKey={(f) => f._id}
          emptyState={
            <EmptyState
              icon={<CalendarClock className="h-5 w-5" />}
              title="No follow-ups in this view"
              description="Schedule callbacks directly on leads or from post-call outcomes."
              action={<Button onClick={() => setCreateOpen(true)}>Schedule Follow-up</Button>}
            />
          }
          columns={[
            {
              key: 'lead',
              header: 'Lead & Customer',
              render: (f) => (
                <div>
                  <p className="font-semibold text-[#F5F8F6]">
                    {typeof f.leadId === 'object' && f.leadId ? f.leadId.title : 'Lead'}
                  </p>
                  <p className="text-xs text-[#9BAAA2]">
                    {typeof f.customerId === 'object' && f.customerId
                      ? `${f.customerId.name} (${f.customerId.primaryPhone})`
                      : 'Customer'}
                  </p>
                </div>
              ),
            },
            {
              key: 'due',
              header: 'Due Date',
              render: (f) => (
                <div className="text-xs">
                  <p className="font-medium text-[#F5F8F6]">{formatDate(f.scheduledAt)}</p>
                  <p className="text-[#9BAAA2]">{formatDateTime(f.scheduledAt)}</p>
                </div>
              ),
            },
            {
              key: 'priority',
              header: 'Priority',
              render: (f) => <Badge variant={getStatusVariant(f.priority)}>{f.priority}</Badge>,
            },
            {
              key: 'status',
              header: 'Status',
              render: (f) => <Badge variant={getStatusVariant(f.status)}>{f.status}</Badge>,
            },
            {
              key: 'owner',
              header: 'Assigned To',
              render: (f) => (
                <span className="text-xs text-[#9BAAA2]">
                  {typeof f.assignedTo === 'object' && f.assignedTo
                    ? f.assignedTo.fullName
                    : user?.fullName || 'Agent'}
                </span>
              ),
            },
            {
              key: 'actions',
              header: 'Actions',
              className: 'text-right',
              render: (f) =>
                f.status !== FOLLOWUP_STATUS.COMPLETED ? (
                  <div className="flex justify-end gap-1.5">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setRescheduleTarget(f);
                        setRescheduleAt('');
                      }}
                      leftIcon={<Clock className="h-3.5 w-3.5" />}
                    >
                      Reschedule
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => handleComplete(f)}
                      leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                    >
                      Complete
                    </Button>
                  </div>
                ) : (
                  <span className="text-xs text-[#20E58B]">Done</span>
                ),
            },
          ]}
        />
        <Pagination meta={meta} onPageChange={setPage} />
      </Card>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Schedule Follow-up">
        <form onSubmit={handleCreate} className="space-y-4">
          <Select
            label="Target Lead"
            required
            value={formState.leadId}
            onChange={(e) => setFormState((s) => ({ ...s, leadId: e.target.value }))}
            placeholder="Select Lead..."
            options={leads.map((l) => ({ label: `${l.leadCode} • ${l.title}`, value: l._id }))}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Scheduled Date & Time"
              type="datetime-local"
              required
              value={formState.scheduledAt}
              onChange={(e) => setFormState((s) => ({ ...s, scheduledAt: e.target.value }))}
            />
            <Select
              label="Priority"
              value={formState.priority}
              onChange={(e) => setFormState((s) => ({ ...s, priority: e.target.value }))}
              options={Object.values(FOLLOWUP_PRIORITY).map((p) => ({ label: p, value: p }))}
            />
          </div>
          <Input
            label="Notes (Optional)"
            value={formState.notes}
            onChange={(e) => setFormState((s) => ({ ...s, notes: e.target.value }))}
          />
          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Schedule
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(rescheduleTarget)}
        onClose={() => setRescheduleTarget(null)}
        title="Reschedule Follow-up"
      >
        <form onSubmit={handleReschedule} className="space-y-4">
          <Input
            label="New Date & Time"
            type="datetime-local"
            required
            value={rescheduleAt}
            onChange={(e) => setRescheduleAt(e.target.value)}
          />
          <div className="flex justify-end gap-2.5">
            <Button type="button" variant="secondary" onClick={() => setRescheduleTarget(null)}>
              Cancel
            </Button>
            <Button type="submit">Save New Time</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
