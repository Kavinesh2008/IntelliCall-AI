import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  CheckSquare,
  GitBranch,
  MapPin,
  PhoneCall,
  Plus,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { Badge, getStatusVariant } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card, CardHeader } from '../../components/common/Card';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { PageSkeleton } from '../../components/common/LoadingSkeleton';
import { AnimatedCounter } from '../../components/common/MotionPrimitives';
import { StatCard } from '../../components/common/StatCard';
import { ROLES } from '../../constants/enums';
import { useAuth } from '../../contexts/AuthContext';
import { analyticsService } from '../../services/analytics/analyticsService';
import { normalizeApiError } from '../../services/api/error';
import { branchService } from '../../services/branches/branchService';
import { callService } from '../../services/calls/callService';
import { customerService } from '../../services/customers/customerService';
import { employeeService } from '../../services/employees/employeeService';
import { followupService } from '../../services/followups/followupService';
import { leadService } from '../../services/leads/leadService';
import { taskService } from '../../services/tasks/taskService';
import type { AuthUser, Branch, CallRecord, FollowUpRecord, Lead, TaskRecord } from '../../types/api';
import { formatDateTime } from '../../utils/format';

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Super Admin state
  const [branchesList, setBranchesList] = useState<Branch[]>([]);
  const [branchAdminsList, setBranchAdminsList] = useState<AuthUser[]>([]);

  // Branch Admin state
  const [branchCounts, setBranchCounts] = useState({
    totalLeads: 0,
    newLeads: 0,
    customers: 0,
    followUpsDue: 0,
    completedFollowUps: 0,
    totalCalls: 0,
    completedCalls: 0,
  });
  const [recentCalls, setRecentCalls] = useState<CallRecord[]>([]);
  const [recentLeads, setRecentLeads] = useState<Lead[]>([]);
  const [upcomingFollowUps, setUpcomingFollowUps] = useState<FollowUpRecord[]>([]);
  const [telecallerStats, setTelecallerStats] = useState({
    todaysCalls: 0,
    connectedCalls: 0,
    pendingFollowUps: 0,
    overdueFollowUps: 0,
    interestedLeads: 0,
    remainingTasks: 0,
  });
  const [nextActions, setNextActions] = useState<
    Array<{
      id: string;
      customerName: string;
      phone: string;
      reason: string;
      urgency: 'overdue' | 'today' | 'new';
      leadId: string;
      followUpId?: string;
    }>
  >([]);

  const loadDashboard = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);

    try {
      if (user.role === ROLES.SUPER_ADMIN) {
        const [branchesRes, adminsRes] = await Promise.all([
          branchService.list({ limit: 50 }).catch(() => ({ branches: [] as Branch[] })),
          employeeService
            .list({ limit: 50, role: ROLES.BRANCH_ADMIN })
            .catch(() => ({ employees: [] as AuthUser[] })),
        ]);
        setBranchesList(branchesRes.branches || []);
        setBranchAdminsList(adminsRes.employees || []);
      } else if (user.role === ROLES.TELECALLER || user.role === ROLES.EMPLOYEE) {
        const [leadsRes, callsRes, fuRes, taskRes] = await Promise.all([
          leadService.list({ limit: 50 }).catch(() => ({ leads: [] as Lead[] })),
          callService.list({ limit: 50 }).catch(() => ({ calls: [] as CallRecord[] })),
          followupService.list({ limit: 50 }).catch(() => ({ followUps: [] as FollowUpRecord[] })),
          taskService.list({ limit: 30 }).catch(() => ({ tasks: [] as TaskRecord[] })),
        ]);

        const now = new Date();
        const todayStr = now.toDateString();
        const allCalls = callsRes.calls || [];
        const allFus = fuRes.followUps || [];
        const allLeads = leadsRes.leads || [];
        const allTasks = taskRes.tasks || [];

        const todaysCalls = allCalls.filter(
          (c) => new Date(c.startedAt || c.createdAt).toDateString() === todayStr
        ).length;
        const connectedCalls = allCalls.filter((c) =>
          ['ANSWERED', 'CONNECTED', 'COMPLETED'].includes(c.status)
        ).length;

        const openFus = allFus.filter((f) => ['PENDING', 'RESCHEDULED'].includes(f.status));
        const overdueFus = openFus.filter((f) => new Date(f.scheduledAt) < now);
        const dueTodayFus = openFus.filter(
          (f) => new Date(f.scheduledAt).toDateString() === todayStr && new Date(f.scheduledAt) >= now
        );

        const interestedLeads = allLeads.filter((l) => l.status === 'INTERESTED').length;
        const pendingTasks = allTasks.filter((t) => t.status !== 'COMPLETED').length;

        setTelecallerStats({
          todaysCalls,
          connectedCalls,
          pendingFollowUps: openFus.length,
          overdueFollowUps: overdueFus.length,
          interestedLeads,
          remainingTasks: dueTodayFus.length + pendingTasks,
        });

        const actions: Array<{
          id: string;
          customerName: string;
          phone: string;
          reason: string;
          urgency: 'overdue' | 'today' | 'new';
          leadId: string;
          followUpId?: string;
        }> = [];

        overdueFus.forEach((f) => {
          const leadObj = typeof f.leadId === 'object' && f.leadId ? f.leadId : null;
          const custObj = typeof f.customerId === 'object' && f.customerId ? f.customerId : null;
          actions.push({
            id: `fu-${f._id}`,
            customerName: custObj?.name || leadObj?.title || 'Customer',
            phone: custObj?.primaryPhone || '',
            reason: 'Follow-up overdue — call as soon as possible',
            urgency: 'overdue',
            leadId: leadObj?._id || String(f.leadId),
            followUpId: f._id,
          });
        });

        dueTodayFus.forEach((f) => {
          const leadObj = typeof f.leadId === 'object' && f.leadId ? f.leadId : null;
          const custObj = typeof f.customerId === 'object' && f.customerId ? f.customerId : null;
          actions.push({
            id: `fu-${f._id}`,
            customerName: custObj?.name || leadObj?.title || 'Customer',
            phone: custObj?.primaryPhone || '',
            reason: 'Follow-up due today',
            urgency: 'today',
            leadId: leadObj?._id || String(f.leadId),
            followUpId: f._id,
          });
        });

        allLeads
          .filter((l) => l.status === 'NEW')
          .slice(0, 5)
          .forEach((l) => {
            const custObj = typeof l.customerId === 'object' && l.customerId ? l.customerId : null;
            if (!actions.some((a) => a.leadId === l._id)) {
              actions.push({
                id: `lead-${l._id}`,
                customerName: custObj?.name || l.title,
                phone: custObj?.primaryPhone || '',
                reason: 'First call pending',
                urgency: 'new',
                leadId: l._id,
              });
            }
          });

        setNextActions(actions.slice(0, 8));
      } else {
        const [leadsRes, newLeadsRes, customersRes, callsRes, dueFuRes, doneFuRes, overviewRes] =
          await Promise.all([
            leadService.list({ limit: 5 }).catch(() => ({ leads: [] as Lead[], meta: { total: 0 } })),
            leadService
              .list({ limit: 1, status: 'NEW' })
              .catch(() => ({ leads: [] as Lead[], meta: { total: 0 } })),
            customerService.list({ limit: 1 }).catch(() => ({ customers: [], meta: { total: 0 } })),
            callService.list({ limit: 5 }).catch(() => ({ calls: [] as CallRecord[], meta: { total: 0 } })),
            followupService
              .list({ limit: 5, status: 'PENDING' })
              .catch(() => ({ followUps: [] as FollowUpRecord[], meta: { total: 0 } })),
            followupService
              .list({ limit: 1, status: 'COMPLETED' })
              .catch(() => ({ followUps: [] as FollowUpRecord[], meta: { total: 0 } })),
            analyticsService.getManagementOverview({ includeSimulated: 'true' }).catch(() => null),
          ]);

        const m = overviewRes?.metrics;
        setBranchCounts({
          totalLeads: leadsRes.meta?.total ?? leadsRes.leads.length,
          newLeads: newLeadsRes.meta?.total ?? newLeadsRes.leads.length,
          customers: customersRes.meta?.total ?? 0,
          followUpsDue: dueFuRes.meta?.total ?? dueFuRes.followUps.length,
          completedFollowUps: doneFuRes.meta?.total ?? 0,
          totalCalls: m?.totalCalls ?? callsRes.meta?.total ?? callsRes.calls.length,
          completedCalls: m?.completedCalls ?? 0,
        });
        setRecentLeads(leadsRes.leads || []);
        setRecentCalls(callsRes.calls || []);
        setUpcomingFollowUps(dueFuRes.followUps || []);
      }
    } catch (err) {
      setError(normalizeApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  if (loading) return <PageSkeleton />;

  if (user?.role === ROLES.SUPER_ADMIN) {
    const totalBranches = branchesList.length;
    const activeBranches = branchesList.filter((b) => b.status === 'ACTIVE').length;
    const inactiveBranches = totalBranches - activeBranches;

    return (
      <div className="space-y-6">
        {error && <ErrorBanner message={error} onRetry={loadDashboard} />}

        <div className="neu-banner flex flex-wrap items-center justify-between gap-5 rounded-3xl p-6 text-white sm:p-7">
          <div className="flex items-center gap-4">
            <img
              src="/assets/hero-telecaller-3d.jpg"
              alt="IntelliCall Organization Workspace"
              className="hidden h-20 w-28 shrink-0 rounded-2xl border border-white/20 object-cover shadow-lg xl:block"
            />
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#22D3EE]">
                {user.organizationName || 'Organization Administration'}
              </p>
              <h2 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-white sm:text-[32px]">
                Organization Overview
              </h2>
              <p className="mt-1 text-sm font-medium text-[#CBD5E1]">
                Welcome back, {user.fullName}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link to="/branches">
              <Button size="md" leftIcon={<Plus className="h-4 w-4" />}>
                Create Branch
              </Button>
            </Link>
            <Link to="/branch-admins">
              <Button variant="secondary" size="md" leftIcon={<ShieldCheck className="h-4 w-4" />}>
                Create Branch Admin
              </Button>
            </Link>
            <Link to="/branches">
              <Button variant="secondary" size="md" leftIcon={<MapPin className="h-4 w-4" />}>
                View Branches
              </Button>
            </Link>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            accent="blue"
            title="Total Branches"
            value={<AnimatedCounter value={totalBranches} />}
            subtitle="Organization branches"
            icon={<MapPin className="h-5 w-5" />}
          />
          <StatCard
            accent="emerald"
            title="Active Branches"
            value={<AnimatedCounter value={activeBranches} />}
            subtitle="Operational branches"
            icon={<CheckCircle2 className="h-5 w-5" />}
          />
          <StatCard
            accent="amber"
            title="Inactive Branches"
            value={<AnimatedCounter value={inactiveBranches} />}
            subtitle="Paused or disabled"
            icon={<MapPin className="h-5 w-5" />}
          />
          <StatCard
            accent="cyan"
            title="Branch Admin Accounts"
            value={<AnimatedCounter value={branchAdminsList.length} />}
            subtitle="Authorized branch admins"
            icon={<ShieldCheck className="h-5 w-5" />}
          />
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader
              title="Branch Overview"
              description="Branches and current operational status"
              action={
                <Link to="/branches" className="text-sm font-semibold text-[#38BDF8] hover:underline">
                  View Branches <ArrowRight className="inline h-3.5 w-3.5" />
                </Link>
              }
            />
            {branchesList.length === 0 ? (
              <EmptyState
                icon={<MapPin className="h-6 w-6" />}
                title="No branches created yet"
                description="Create your first branch before assigning a Branch Admin."
                action={
                  <Link to="/branches">
                    <Button leftIcon={<Plus className="h-4 w-4" />}>Create Branch</Button>
                  </Link>
                }
              />
            ) : (
              <div className="space-y-3">
                {branchesList.slice(0, 6).map((b) => (
                  <div
                    key={b._id}
                    className="neu-elevated flex items-center justify-between rounded-2xl px-4 py-3.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[15px] font-bold text-[#F8FAFC]">{b.name}</p>
                      <p className="text-xs font-medium text-[#A5B4C8]">
                        Code: {b.code} • Created {formatDateTime(b.createdAt)}
                      </p>
                    </div>
                    <Badge variant={getStatusVariant(b.status)}>{b.status}</Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card>
            <CardHeader
              title="Branch Admin Overview"
              description="Administrators assigned across your branches"
              action={
                <Link to="/branch-admins" className="text-sm font-semibold text-[#38BDF8] hover:underline">
                  Manage <ArrowRight className="inline h-3.5 w-3.5" />
                </Link>
              }
            />
            {branchAdminsList.length === 0 ? (
              <EmptyState
                icon={<ShieldCheck className="h-6 w-6" />}
                title="No Branch Admins yet"
                description="Create a Branch Admin account and assign them to an active branch."
                action={
                  <Link to="/branch-admins">
                    <Button leftIcon={<Plus className="h-4 w-4" />}>Create Branch Admin</Button>
                  </Link>
                }
              />
            ) : (
              <div className="space-y-3">
                {branchAdminsList.slice(0, 6).map((admin) => (
                  <div
                    key={admin._id}
                    className="neu-elevated flex items-center justify-between rounded-2xl px-4 py-3.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[15px] font-bold text-[#F8FAFC]">{admin.fullName}</p>
                      <p className="truncate text-xs font-medium text-[#A5B4C8]">
                        {admin.username ? `@${admin.username} • ` : ''}
                        {admin.email}
                      </p>
                    </div>
                    <Badge variant={getStatusVariant(admin.status)}>{admin.status}</Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    );
  }

  if (user?.role === ROLES.TELECALLER || user?.role === ROLES.EMPLOYEE) {
    return (
      <div className="space-y-6">
        {error && <ErrorBanner message={error} onRetry={loadDashboard} />}

        <div className="neu-banner flex flex-wrap items-center justify-between gap-5 rounded-3xl p-6 text-white sm:p-7">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#22D3EE]">
              {user.branchName || 'Telecaller Workspace'} {user.extensionNumber ? `• Ext ${user.extensionNumber}` : ''}
            </p>
            <h2 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-white sm:text-[32px]">
              Welcome back, {user.fullName}
            </h2>
            <p className="mt-1 text-sm font-medium text-[#CBD5E1]">
              Here is who to call next and what follow-ups need your attention today.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link to="/follow-ups">
              <Button size="md" leftIcon={<CalendarClock className="h-4 w-4" />}>
                Open Follow-ups
              </Button>
            </Link>
            <Link to="/calls">
              <Button variant="secondary" size="md" leftIcon={<PhoneCall className="h-4 w-4" />}>
                Calling Workspace
              </Button>
            </Link>
          </div>
        </div>

        {/* 6 Clear Telecaller Summary Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <StatCard
            accent="blue"
            title="Today's Calls"
            value={<AnimatedCounter value={telecallerStats.todaysCalls} />}
            subtitle="Calls you started today"
            icon={<PhoneCall className="h-5 w-5" />}
          />
          <StatCard
            accent="emerald"
            title="Connected Calls"
            value={<AnimatedCounter value={telecallerStats.connectedCalls} />}
            subtitle="Calls answered by customers"
            icon={<CheckCircle2 className="h-5 w-5" />}
          />
          <StatCard
            accent="cyan"
            title="Pending Follow-ups"
            value={<AnimatedCounter value={telecallerStats.pendingFollowUps} />}
            subtitle="Scheduled callbacks waiting"
            icon={<CalendarClock className="h-5 w-5" />}
          />
          <StatCard
            accent="rose"
            title="Overdue Follow-ups"
            value={<AnimatedCounter value={telecallerStats.overdueFollowUps} />}
            subtitle="Missed callbacks to call first"
            icon={<AlertTriangle className="h-5 w-5" />}
          />
          <StatCard
            accent="violet"
            title="Interested Leads"
            value={<AnimatedCounter value={telecallerStats.interestedLeads} />}
            subtitle="Customers ready for next step"
            icon={<Sparkles className="h-5 w-5" />}
          />
          <StatCard
            accent="amber"
            title="Today's Remaining Tasks"
            value={<AnimatedCounter value={telecallerStats.remainingTasks} />}
            subtitle="Callbacks due today & open tasks"
            icon={<CheckSquare className="h-5 w-5" />}
          />
        </div>

        {/* My Next Actions */}
        <Card>
          <CardHeader
            title="My Next Actions"
            description="Start at the top — click Call Now to dial a customer directly."
            action={
              <Link to="/follow-ups" className="text-sm font-semibold text-[#38BDF8] hover:underline">
                View all follow-ups <ArrowRight className="inline h-3.5 w-3.5" />
              </Link>
            }
          />
          {nextActions.length === 0 ? (
            <EmptyState
              icon={<CheckCircle2 className="h-6 w-6 text-emerald-700" />}
              title="You're all caught up!"
              description="No overdue follow-ups or pending first calls right now. Open Calling Workspace to dial any number."
              action={
                <Link to="/calls">
                  <Button leftIcon={<PhoneCall className="h-4 w-4" />}>Open Calling Workspace</Button>
                </Link>
              }
            />
          ) : (
            <div className="space-y-3">
              {nextActions.map((item) => (
                <div
                  key={item.id}
                  className="neu-elevated flex flex-wrap items-center justify-between gap-4 rounded-2xl px-5 py-4"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-base font-bold text-[#F8FAFC]">
                        {item.urgency === 'new' ? `Contact ${item.customerName}` : `Call ${item.customerName}`}
                      </p>
                      <Badge
                        variant={
                          item.urgency === 'overdue'
                            ? 'rose'
                            : item.urgency === 'today'
                              ? 'amber'
                              : 'sky'
                        }
                      >
                        {item.urgency === 'overdue'
                          ? 'Overdue'
                          : item.urgency === 'today'
                            ? 'Due Today'
                            : 'New Lead'}
                      </Badge>
                    </div>
                    <p className="text-sm font-medium text-[#A5B4C8]">
                      {item.reason} {item.phone ? `• ${item.phone}` : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <Link
                      to={`/calls?leadId=${item.leadId}${item.followUpId ? `&followUpId=${item.followUpId}` : ''}`}
                    >
                      <Button size="sm" leftIcon={<PhoneCall className="h-4 w-4" />}>
                        Call Now
                      </Button>
                    </Link>
                    <Link to="/follow-ups">
                      <Button size="sm" variant="secondary">
                        View Follow-up
                      </Button>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    );
  }

  // BRANCH_ADMIN Dashboard ("Branch Overview")
  return (
    <div className="space-y-6">
      {error && <ErrorBanner message={error} onRetry={loadDashboard} />}

      <div className="neu-banner flex flex-wrap items-center justify-between gap-5 rounded-3xl p-6 text-white sm:p-7">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#22D3EE]">
            {user?.branchName || 'Assigned Branch'}{' '}
            {user?.branchCode ? `(${user.branchCode})` : ''}
          </p>
          <h2 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-white sm:text-[32px]">
            Branch Overview
          </h2>
          <p className="mt-1 text-sm font-medium text-[#CBD5E1]">
            Welcome back, {user?.fullName}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link to="/leads">
            <Button size="md" leftIcon={<GitBranch className="h-4 w-4" />}>
              View Leads
            </Button>
          </Link>
          <Link to="/follow-ups">
            <Button variant="secondary" size="md" leftIcon={<CalendarClock className="h-4 w-4" />}>
              Follow-ups
            </Button>
          </Link>
          <Link to="/calls">
            <Button variant="secondary" size="md" leftIcon={<PhoneCall className="h-4 w-4" />}>
              Calling Workspace
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          accent="blue"
          title="Total Leads"
          value={<AnimatedCounter value={branchCounts.totalLeads} />}
          subtitle={`${branchCounts.newLeads} new leads`}
          icon={<GitBranch className="h-5 w-5" />}
        />
        <StatCard
          accent="amber"
          title="Follow-ups Due"
          value={<AnimatedCounter value={branchCounts.followUpsDue} />}
          subtitle={`${branchCounts.completedFollowUps} completed`}
          icon={<CalendarClock className="h-5 w-5" />}
        />
        <StatCard
          accent="cyan"
          title="Customers & Calls"
          value={<AnimatedCounter value={branchCounts.customers} />}
          subtitle={`${branchCounts.completedCalls} / ${branchCounts.totalCalls} calls completed`}
          icon={<Users className="h-5 w-5" />}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Recent Branch Leads"
            description="Latest leads in your assigned branch"
            action={
              <Link to="/leads" className="text-sm font-semibold text-[#38BDF8] hover:underline">
                All leads <ArrowRight className="inline h-3.5 w-3.5" />
              </Link>
            }
          />
          {recentLeads.length === 0 ? (
            <p className="py-8 text-center text-sm font-medium text-[#A5B4C8]">
              No branch leads recorded yet.
            </p>
          ) : (
            <div className="space-y-2.5">
              {recentLeads.map((l) => (
                <div
                  key={l._id}
                  className="neu-elevated flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate font-bold text-[#F8FAFC]">{l.title}</p>
                    <p className="text-xs font-medium text-[#A5B4C8]">
                      {l.leadCode} • Priority: {l.priority}
                    </p>
                  </div>
                  <Badge variant={getStatusVariant(l.status)}>{l.status}</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <CardHeader
            title="Recent Branch Activity"
            description="Recent calls and pending follow-ups"
            action={
              <Link to="/call-history" className="text-sm font-semibold text-[#38BDF8] hover:underline">
                Call history <ArrowRight className="inline h-3.5 w-3.5" />
              </Link>
            }
          />
          {recentCalls.length === 0 && upcomingFollowUps.length === 0 ? (
            <p className="py-8 text-center text-sm font-medium text-[#A5B4C8]">
              No branch calling or follow-up activity yet.
            </p>
          ) : (
            <div className="space-y-2.5">
              {recentCalls.slice(0, 4).map((c) => (
                <div
                  key={c._id}
                  className="neu-elevated flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate font-bold text-[#F8FAFC]">
                      {typeof c.customerId === 'object' && c.customerId
                        ? c.customerId.name
                        : c.customerNumber}
                    </p>
                    <p className="text-xs font-medium text-[#A5B4C8]">
                      {c.callCode} • {formatDateTime(c.createdAt)}
                    </p>
                  </div>
                  <Badge variant={getStatusVariant(c.status)}>{c.status}</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
