import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CalendarClock,
  CheckCircle2,
  Clock,
  Eye,
  LayoutGrid,
  Phone,
  PhoneCall,
  Plus,
  User,
} from 'lucide-react';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { CalendarView } from '../../components/common/CalendarView';
import { Card } from '../../components/common/Card';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { Input } from '../../components/common/Input';
import { PageSkeleton } from '../../components/common/LoadingSkeleton';
import { Modal } from '../../components/common/Modal';
import { PageHeader } from '../../components/common/PageHeader';
import { Pagination } from '../../components/common/Pagination';
import { Select } from '../../components/common/Select';
import { FOLLOWUP_PRIORITY, FOLLOWUP_STATUS } from '../../constants/enums';
import { useToast } from '../../contexts/ToastContext';
import { normalizeApiError } from '../../services/api/error';
import { followupService } from '../../services/followups/followupService';
import { leadService } from '../../services/leads/leadService';
import type { FollowUpRecord, Lead, PaginationMeta } from '../../types/api';
import { formatDateTime } from '../../utils/format';

type FuFilter = 'ALL' | 'TODAY' | 'OVERDUE' | 'UPCOMING' | 'COMPLETED';

function getFollowUpTimingInfo(fu: FollowUpRecord): {
  category: 'OVERDUE' | 'TODAY' | 'UPCOMING' | 'COMPLETED';
  label: string;
  variant: 'rose' | 'amber' | 'sky' | 'emerald';
} {
  if (fu.status === FOLLOWUP_STATUS.COMPLETED) {
    return { category: 'COMPLETED', label: 'Completed', variant: 'emerald' };
  }

  const now = new Date();
  const scheduled = new Date(fu.scheduledAt);
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfTomorrow = new Date(startOfToday.getTime() + 86400000);
  const startOfDayAfter = new Date(startOfTomorrow.getTime() + 86400000);

  if (scheduled < now) {
    const diffDays = Math.floor((startOfToday.getTime() - new Date(scheduled.getFullYear(), scheduled.getMonth(), scheduled.getDate()).getTime()) / 86400000);
    if (diffDays <= 0) {
      return { category: 'OVERDUE', label: 'Overdue Today', variant: 'rose' };
    }
    return {
      category: 'OVERDUE',
      label: `Overdue by ${diffDays} ${diffDays === 1 ? 'day' : 'days'}`,
      variant: 'rose',
    };
  }

  if (scheduled >= startOfToday && scheduled < startOfTomorrow) {
    return { category: 'TODAY', label: 'Due Today', variant: 'amber' };
  }

  if (scheduled >= startOfTomorrow && scheduled < startOfDayAfter) {
    return { category: 'UPCOMING', label: 'Upcoming — Tomorrow', variant: 'sky' };
  }

  return { category: 'UPCOMING', label: 'Upcoming', variant: 'sky' };
}

function formatFriendlyLeadStatus(status?: string): string {
  if (!status) return 'Active';
  return status
    .toLowerCase()
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export const FollowUpsPage: React.FC = () => {
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [followUps, setFollowUps] = useState<FollowUpRecord[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<FuFilter>('ALL');
  const [viewMode, setViewMode] = useState<'CARDS' | 'CALENDAR'>('CARDS');
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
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

  const [detailTarget, setDetailTarget] = useState<FollowUpRecord | null>(null);
  const [rescheduleTarget, setRescheduleTarget] = useState<FollowUpRecord | null>(null);
  const [rescheduleAt, setRescheduleAt] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [fuRes, leadRes] = await Promise.all([
        followupService.list({ page, limit: 50 }),
        leadService.list({ limit: 50 }),
      ]);
      setFollowUps(fuRes.followUps || []);
      setMeta(fuRes.meta);
      setLeads(leadRes.leads || []);
    } catch (err) {
      setError(normalizeApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const categorized = useMemo(() => {
    const overdue: FollowUpRecord[] = [];
    const today: FollowUpRecord[] = [];
    const upcoming: FollowUpRecord[] = [];
    const completed: FollowUpRecord[] = [];

    for (const fu of followUps) {
      const info = getFollowUpTimingInfo(fu);
      if (info.category === 'OVERDUE') overdue.push(fu);
      else if (info.category === 'TODAY') today.push(fu);
      else if (info.category === 'UPCOMING') upcoming.push(fu);
      else completed.push(fu);
    }

    return { overdue, today, upcoming, completed };
  }, [followUps]);

  const handleCallNow = (fu: FollowUpRecord) => {
    const leadId = typeof fu.leadId === 'object' && fu.leadId ? fu.leadId._id : String(fu.leadId);
    navigate(`/calls?leadId=${leadId}&followUpId=${fu._id}`);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.leadId || !formState.scheduledAt) return;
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
      showToast({
        title: 'Could not schedule follow-up',
        description: normalizeApiError(err).message,
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleComplete = async (fu: FollowUpRecord) => {
    try {
      await followupService.complete(fu._id, { completionNotes: 'Completed from Follow-ups' });
      showToast({ title: 'Follow-up marked completed', variant: 'success' });
      await loadData();
    } catch (err) {
      showToast({
        title: 'Could not mark completed',
        description: normalizeApiError(err).message,
        variant: 'error',
      });
    }
  };

  const handleReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleTarget || !rescheduleAt) return;
    setSubmitting(true);
    try {
      await followupService.reschedule(rescheduleTarget._id, {
        scheduledAt: new Date(rescheduleAt).toISOString(),
      });
      showToast({ title: 'Follow-up rescheduled', variant: 'success' });
      setRescheduleTarget(null);
      setRescheduleAt('');
      await loadData();
    } catch (err) {
      showToast({
        title: 'Could not reschedule',
        description: normalizeApiError(err).message,
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const renderFollowUpCard = (fu: FollowUpRecord) => {
    const timing = getFollowUpTimingInfo(fu);
    const leadObj = typeof fu.leadId === 'object' && fu.leadId ? fu.leadId : null;
    const custObj = typeof fu.customerId === 'object' && fu.customerId ? fu.customerId : null;
    const assignee = typeof fu.assignedTo === 'object' && fu.assignedTo ? fu.assignedTo : null;
    const isCompleted = fu.status === FOLLOWUP_STATUS.COMPLETED;

    return (
      <div
        key={fu._id}
        className="neu-elevated flex flex-col justify-between gap-4 rounded-2xl p-5 transition hover:shadow-lg"
      >
        <div className="space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h4 className="font-display text-lg font-extrabold text-[#F8FAFC]">
                {custObj?.name || leadObj?.title || 'Customer'}
              </h4>
              <p className="mt-0.5 inline-flex items-center gap-1.5 font-mono text-sm font-bold text-[#38BDF8]">
                <Phone className="h-3.5 w-3.5" />
                {custObj?.primaryPhone || 'Phone not on file'}
              </p>
            </div>
            <Badge variant={timing.variant}>{timing.label}</Badge>
          </div>

          <div className="grid gap-2 rounded-xl neu-inset p-3 text-xs font-medium text-[#A5B4C8]">
            <div className="flex items-center justify-between gap-2">
              <span>Next Follow-up</span>
              <span className="font-bold text-[#F8FAFC]">{formatDateTime(fu.scheduledAt)}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span>Lead Status</span>
              <span className="font-bold text-[#F8FAFC]">
                {formatFriendlyLeadStatus(leadObj?.status)}
              </span>
            </div>
            {fu.outcome && (
              <div className="flex items-center justify-between gap-2">
                <span>Previous Outcome</span>
                <span className="font-bold text-[#F8FAFC]">
                  {formatFriendlyLeadStatus(fu.outcome)}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between gap-2">
              <span>Assigned To</span>
              <span className="inline-flex items-center gap-1 font-semibold text-[#F8FAFC]">
                <User className="h-3 w-3" /> {assignee?.fullName || 'You'}
              </span>
            </div>
          </div>

          {fu.notes && (
            <p className="line-clamp-2 text-sm text-[#A5B4C8]">
              <strong className="text-[#F8FAFC]">Notes:</strong> {fu.notes}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-slate-700/60/15 pt-3">
          {!isCompleted && (
            <Button
              size="sm"
              onClick={() => handleCallNow(fu)}
              leftIcon={<PhoneCall className="h-3.5 w-3.5" />}
            >
              Call Now
            </Button>
          )}
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setDetailTarget(fu)}
            leftIcon={<Eye className="h-3.5 w-3.5" />}
          >
            View Details
          </Button>
          {!isCompleted && (
            <>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setRescheduleTarget(fu);
                  setRescheduleAt('');
                }}
                leftIcon={<Clock className="h-3.5 w-3.5" />}
              >
                Reschedule
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => handleComplete(fu)}
                leftIcon={<CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />}
              >
                Mark Completed
              </Button>
            </>
          )}
        </div>
      </div>
    );
  };

  if (loading) return <PageSkeleton />;

  const renderSection = (title: string, items: FollowUpRecord[], emptyMsg: string) => (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-xl font-extrabold text-[#F8FAFC]">
          {title} ({items.length})
        </h3>
      </div>
      {items.length === 0 ? (
        <Card>
          <p className="py-4 text-center text-sm font-medium text-[#A5B4C8]">{emptyMsg}</p>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map(renderFollowUpCard)}
        </div>
      )}
    </section>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Telecaller Queue"
        title="Follow-ups"
        description="See who to call next, when they are due, and start calls in one click."
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setViewMode((v) => (v === 'CARDS' ? 'CALENDAR' : 'CARDS'))}
              leftIcon={
                viewMode === 'CARDS' ? (
                  <CalendarClock className="h-4 w-4" />
                ) : (
                  <LayoutGrid className="h-4 w-4" />
                )
              }
            >
              {viewMode === 'CARDS' ? 'Calendar View' : 'Card View'}
            </Button>
            <Button onClick={() => setCreateOpen(true)} leftIcon={<Plus className="h-4 w-4" />}>
              Schedule Follow-up
            </Button>
          </div>
        }
      />

      {error && <ErrorBanner message={error} onRetry={loadData} />}

      {/* Simple Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ['ALL', `All (${followUps.length})`],
            ['TODAY', `Today (${categorized.today.length})`],
            ['OVERDUE', `Overdue (${categorized.overdue.length})`],
            ['UPCOMING', `Upcoming (${categorized.upcoming.length})`],
            ['COMPLETED', `Completed (${categorized.completed.length})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              setPage(1);
              setFilter(key);
            }}
            className={`rounded-full px-4 py-2 text-sm font-bold transition ${
              filter === key
                ? 'bg-gradient-to-r from-[#3B6FF5] to-[#2563EB] text-white shadow-md'
                : 'neu-elevated text-[#A5B4C8] hover:text-[#F8FAFC]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {viewMode === 'CALENDAR' ? (
        <CalendarView
          events={followUps.map((f) => {
            const cust = typeof f.customerId === 'object' && f.customerId ? f.customerId : null;
            const lead = typeof f.leadId === 'object' && f.leadId ? f.leadId : null;
            return {
              id: f._id,
              title: cust?.name || lead?.title || 'Follow-up',
              date: new Date(f.scheduledAt),
              status: f.status,
              subtitle: cust?.primaryPhone || '',
            };
          })}
          selectedDate={selectedDate}
          onSelectDate={(d) => setSelectedDate(d)}
          onEventClick={(id) => {
            const match = followUps.find((f) => f._id === id);
            if (match) setDetailTarget(match);
          }}
        />
      ) : followUps.length === 0 ? (
        <EmptyState
          icon={<CheckCircle2 className="h-6 w-6 text-emerald-700" />}
          title="No follow-ups scheduled yet"
          description="No follow-ups due today. You're all caught up!"
          action={
            <Button onClick={() => setCreateOpen(true)} leftIcon={<Plus className="h-4 w-4" />}>
              Schedule Follow-up
            </Button>
          }
        />
      ) : (
        <div className="space-y-8">
          {(filter === 'ALL' || filter === 'OVERDUE') &&
            (filter === 'OVERDUE' || categorized.overdue.length > 0) &&
            renderSection(
              'Overdue',
              categorized.overdue,
              'No overdue follow-ups. Great job staying on track!'
            )}

          {(filter === 'ALL' || filter === 'TODAY') &&
            renderSection(
              'Due Today',
              categorized.today,
              "No follow-ups due today. You're all caught up!"
            )}

          {(filter === 'ALL' || filter === 'UPCOMING') &&
            renderSection(
              'Upcoming',
              categorized.upcoming,
              'No upcoming follow-ups scheduled.'
            )}

          {(filter === 'ALL' || filter === 'COMPLETED') &&
            (filter === 'COMPLETED' || categorized.completed.length > 0) &&
            renderSection(
              'Completed',
              categorized.completed,
              'No completed follow-ups yet.'
            )}
        </div>
      )}

      <Pagination meta={meta} onPageChange={setPage} />

      {/* Schedule Follow-up Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Schedule Follow-up"
        description="Choose a customer lead and when you want to call them back."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <Select
            label="Customer / Lead"
            required
            value={formState.leadId}
            onChange={(e) => setFormState((s) => ({ ...s, leadId: e.target.value }))}
            placeholder="Select a customer lead"
            options={leads.map((l) => {
              const cust = typeof l.customerId === 'object' && l.customerId ? l.customerId : null;
              return {
                label: `${cust?.name || l.title} (${cust?.primaryPhone || l.leadCode})`,
                value: l._id,
              };
            })}
          />
          <Input
            label="Date & Time"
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
          <Input
            label="Notes"
            placeholder="What should you discuss on this call?"
            value={formState.notes}
            onChange={(e) => setFormState((s) => ({ ...s, notes: e.target.value }))}
          />
          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Save Follow-up
            </Button>
          </div>
        </form>
      </Modal>

      {/* View Details Modal */}
      <Modal
        open={Boolean(detailTarget)}
        onClose={() => setDetailTarget(null)}
        title="Follow-up Details"
      >
        {detailTarget && (
          <div className="space-y-4 text-sm">
            <div className="neu-inset space-y-2.5 rounded-2xl p-4">
              <div className="flex justify-between">
                <span className="text-[#A5B4C8]">Customer</span>
                <span className="font-bold text-[#F8FAFC]">
                  {typeof detailTarget.customerId === 'object' && detailTarget.customerId
                    ? detailTarget.customerId.name
                    : 'Customer'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#A5B4C8]">Phone</span>
                <span className="font-mono font-bold text-[#38BDF8]">
                  {typeof detailTarget.customerId === 'object' && detailTarget.customerId
                    ? detailTarget.customerId.primaryPhone
                    : '—'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#A5B4C8]">Scheduled For</span>
                <span className="font-bold text-[#F8FAFC]">
                  {formatDateTime(detailTarget.scheduledAt)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#A5B4C8]">Notes</span>
                <span className="font-medium text-[#F8FAFC]">{detailTarget.notes || '—'}</span>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setDetailTarget(null)}>
                Close
              </Button>
              {detailTarget.status !== FOLLOWUP_STATUS.COMPLETED && (
                <Button
                  onClick={() => {
                    const target = detailTarget;
                    setDetailTarget(null);
                    handleCallNow(target);
                  }}
                  leftIcon={<PhoneCall className="h-4 w-4" />}
                >
                  Call Now
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Reschedule Modal */}
      <Modal
        open={Boolean(rescheduleTarget)}
        onClose={() => setRescheduleTarget(null)}
        title="Reschedule Follow-up"
        description="Choose a new date and time to contact this customer."
      >
        <form onSubmit={handleReschedule} className="space-y-4">
          <Input
            label="New Date & Time"
            type="datetime-local"
            required
            value={rescheduleAt}
            onChange={(e) => setRescheduleAt(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setRescheduleTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Save New Time
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
