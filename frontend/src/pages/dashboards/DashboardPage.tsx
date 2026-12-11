import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bell,
  Building2,
  CalendarClock,
  CheckSquare,
  GitBranch,
  MapPin,
  PhoneCall,
  ShieldCheck,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Badge, getStatusVariant } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card, CardHeader } from '../../components/common/Card';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { PageSkeleton } from '../../components/common/LoadingSkeleton';
import { AnimatedCounter } from '../../components/common/MotionPrimitives';
import { StatCard } from '../../components/common/StatCard';
import { ROLES } from '../../constants/enums';
import { useAuth } from '../../contexts/AuthContext';
import { analyticsService, type AnalyticsDashboardResponse } from '../../services/analytics/analyticsService';
import { normalizeApiError } from '../../services/api/error';
import { auditService } from '../../services/audit/auditService';
import { branchService } from '../../services/branches/branchService';
import { callService } from '../../services/calls/callService';
import { customerService } from '../../services/customers/customerService';
import { employeeService } from '../../services/employees/employeeService';
import { followupService } from '../../services/followups/followupService';
import { leadService } from '../../services/leads/leadService';
import { notificationService } from '../../services/notifications/notificationService';
import { organizationService } from '../../services/organizations/organizationService';
import { reportService } from '../../services/reports/reportService';
import { taskService } from '../../services/tasks/taskService';
import { teamService } from '../../services/teams/teamService';
import type {
  AuditLogRecord,
  AuthUser,
  Branch,
  CallRecord,
  FollowUpRecord,
  Lead,
  NotificationRecord,
  TaskRecord,
} from '../../types/api';
import { formatDateTime, formatDuration } from '../../utils/format';

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [myAnalytics, setMyAnalytics] = useState<AnalyticsDashboardResponse | null>(null);
  const [mgmtAnalytics, setMgmtAnalytics] = useState<AnalyticsDashboardResponse | null>(null);
  const [counts, setCounts] = useState({
    organizations: 0,
    branches: 0,
    employees: 0,
    teams: 0,
    customers: 0,
    leads: 0,
  });
  const [recentCalls, setRecentCalls] = useState<CallRecord[]>([]);
  const [recentLeads, setRecentLeads] = useState<Lead[]>([]);
  const [followUps, setFollowUps] = useState<FollowUpRecord[]>([]);
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [branchChartData, setBranchChartData] = useState<Array<Record<string, unknown>>>([]);
  const [branchesList, setBranchesList] = useState<Branch[]>([]);
  const [branchAdminsList, setBranchAdminsList] = useState<AuthUser[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [datePreset, setDatePreset] = useState<'TODAY' | 'YESTERDAY' | '7D' | '30D'>('30D');

  const loadDashboard = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);

    // Handle unassigned organization gracefully before querying tenant-scoped APIs
    if (!user.organizationId) {
      setLoading(false);
      return;
    }

    try {
      if (user.role === ROLES.SUPER_ADMIN) {
        const [orgRes, branchRes, empRes, auditRes] = await Promise.all([
          organizationService.list({ limit: 1 }),
          branchService.list({ limit: 100 }),
          employeeService.list({ limit: 100 }),
          auditService.list({ limit: 8 }).catch(() => ({ logs: [] as AuditLogRecord[], meta: { total: 0 } })),
        ]);
        const allBranches = branchRes.branches || [];
        const allEmployees = empRes.employees || [];
        const branchAdmins = allEmployees.filter(
          (e) => e.role === ROLES.BRANCH_ADMIN || e.role === ROLES.BRANCH_MANAGER
        );
        setBranchesList(allBranches);
        setBranchAdminsList(branchAdmins);
        setAuditLogs(auditRes.logs || []);
        setCounts((prev) => ({
          ...prev,
          organizations: orgRes.meta.total,
          branches: branchRes.meta.total ?? allBranches.length,
          employees: branchAdmins.length,
        }));
        return;
      }

      const isMgmt = [
        ROLES.BRANCH_ADMIN,
        ROLES.BRANCH_MANAGER,
        ROLES.TEAM_LEADER,
      ].includes(user.role as typeof ROLES.BRANCH_ADMIN);
      const isOps = true;

      const now = new Date();
      let analyticsQuery: Record<string, unknown> = { period: 'MONTHLY', includeSimulated: 'true' };
      if (datePreset === 'TODAY') {
        analyticsQuery = { period: 'DAILY', includeSimulated: 'true' };
      } else if (datePreset === 'YESTERDAY') {
        const yStart = new Date(now);
        yStart.setDate(yStart.getDate() - 1);
        yStart.setHours(0, 0, 0, 0);
        const yEnd = new Date(yStart);
        yEnd.setHours(23, 59, 59, 999);
        analyticsQuery = {
          startDate: yStart.toISOString(),
          endDate: yEnd.toISOString(),
          includeSimulated: 'true',
        };
      } else if (datePreset === '7D') {
        analyticsQuery = { period: 'WEEKLY', includeSimulated: 'true' };
      }

      const [myRes, taskRes, notifRes] = await Promise.all([
        analyticsService.getMyDashboard(analyticsQuery),
        taskService.list({ limit: 5 }),
        notificationService.list({ limit: 5 }),
      ]);
      setMyAnalytics(myRes);
      setTasks(taskRes.tasks);
      setNotifications(notifRes.notifications);

      if (isOps) {
        const [callRes, leadRes, fuRes, teamRes, custRes] = await Promise.all([
          callService.list({ limit: 5 }),
          leadService.list({ limit: 5 }),
          followupService.list({ limit: 5 }),
          teamService.list({ limit: 1 }),
          customerService.list({ limit: 1 }),
        ]);
        setRecentCalls(callRes.calls);
        setRecentLeads(leadRes.leads);
        setFollowUps(fuRes.followUps);
        setCounts((prev) => ({
          ...prev,
          teams: teamRes.meta.total,
          customers: custRes.meta.total,
          leads: leadRes.meta.total,
        }));
      }

      if (isMgmt) {
        const [mgmtRes, empRes, branchRes, brReport] = await Promise.all([
          analyticsService.getManagementOverview(analyticsQuery),
          employeeService.list({ limit: 1 }),
          branchService.list({ limit: 1 }),
          reportService.getBranchReport({ limit: 6, includeSimulated: 'true' }),
        ]);
        setMgmtAnalytics(mgmtRes);
        setBranchChartData(brReport.branches);
        setCounts((prev) => ({
          ...prev,
          employees: empRes.meta.total,
          branches: branchRes.meta.total,
        }));
      }
    } catch (err) {
      setError(normalizeApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [user, datePreset]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  if (loading) return <PageSkeleton />;

  if (user && !user.organizationId) {
    return (
      <Card className="border-[#00C878]/30 bg-gradient-to-br from-[#101714] to-[#0D1E17] p-8">
        <div className="max-w-xl space-y-4">
          <Badge variant="amber">WORKSPACE SETUP REQUIRED</Badge>
          <h2 className="font-display text-2xl font-bold text-[#F5F8F6]">
            {user.role === ROLES.SUPER_ADMIN
              ? 'Create your first Organization to activate IntelliCall AI'
              : 'Your account is awaiting organization assignment'}
          </h2>
          <p className="text-sm text-[#9BAAA2]">
            {user.role === ROLES.SUPER_ADMIN
              ? 'Your Super Admin account is authenticated. Set up your organization profile and first branch to start adding teams, customers, and leads.'
              : 'Publicly registered accounts remain unassigned until an Organization Super Admin or Branch Manager links you to a branch.'}
          </p>
          {user.role === ROLES.SUPER_ADMIN ? (
            <Link to="/organizations">
              <Button>
                Set Up Organization <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          ) : (
            <Link to="/profile">
              <Button variant="secondary">View My Profile</Button>
            </Link>
          )}
        </div>
      </Card>
    );
  }

  const m = (mgmtAnalytics || myAnalytics)?.metrics;
  const chartSource =
    branchChartData.length > 0
      ? branchChartData.map((b) => ({
          name: String(b.branchCode || b.branchName || 'Branch'),
          Leads: Number(b.totalLeads || 0),
          Converted: Number(b.convertedLeads || 0),
          Calls: Number(b.totalCalls || 0),
        }))
      : [
          {
            name: 'Pipeline Metrics',
            Leads: m?.totalAssignedLeads || 0,
            Converted: m?.convertedLeads || 0,
            Calls: m?.totalCalls || 0,
          },
        ];

  const hour = new Date().getHours();
  const timeGreeting = hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening';

  return (
    <div className="space-y-6">
      {error && <ErrorBanner message={error} onRetry={loadDashboard} />}

      {/* 3D Slate-Blue Greeting Banner inspired by reference */}
      <div className="neu-banner flex flex-wrap items-center justify-between gap-5 rounded-3xl p-6 sm:p-7 text-white">
        <div className="flex items-center gap-4">
          <div className="hidden sm:flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#249D9B] to-[#398CC5] font-display text-2xl font-extrabold text-white shadow-lg">
            {user?.fullName?.slice(0, 2).toUpperCase() || 'IC'}
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#7CE7E5]">
              {user?.role.replace('_', ' ')} Workspace {user?.branchName ? `• ${user.branchName}` : ''}
            </p>
            <h2 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-white sm:text-[30px]">
              {timeGreeting}, {user?.fullName}!
            </h2>
            <p className="mt-1 text-sm text-[#C7D7E4]">
              {user?.role === ROLES.SUPER_ADMIN
                ? 'Manage branches, administrators, central telephony lines, and governance activity.'
                : 'Track live branch, team, lead, call, and follow-up performance from one 3D workspace.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {user?.role === ROLES.SUPER_ADMIN ? (
            <>
              <Link to="/branches">
                <Button size="md" leftIcon={<MapPin className="h-4 w-4" />}>
                  Manage Branches
                </Button>
              </Link>
              <Link to="/employees">
                <Button variant="secondary" size="md" leftIcon={<ShieldCheck className="h-4 w-4" />}>
                  Branch Admins
                </Button>
              </Link>
            </>
          ) : (
            <>
              <div className="flex rounded-2xl border border-white/15 bg-[#203549]/90 p-1 text-xs">
                {(
                  [
                    ['TODAY', 'Today'],
                    ['YESTERDAY', 'Yesterday'],
                    ['7D', 'Last 7d'],
                    ['30D', 'Last 30d'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setDatePreset(key)}
                    className={`rounded-xl px-3 py-1.5 font-semibold transition ${
                      datePreset === key
                        ? 'bg-gradient-to-r from-[#249D9B] to-[#398CC5] text-white shadow-sm'
                        : 'text-[#C7D7E4] hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {(user?.role === ROLES.TELECALLER ||
                (user?.role === ROLES.EMPLOYEE && user.canMakeCalls)) && (
                <Link to="/calls">
                  <Button size="md" leftIcon={<PhoneCall className="h-4 w-4" />}>
                    Open Dialer
                  </Button>
                </Link>
              )}
              {user?.role === ROLES.EMPLOYEE && (
                <Link to="/tasks">
                  <Button variant="secondary" size="md" leftIcon={<CheckSquare className="h-4 w-4" />}>
                    My Tasks ({tasks.length})
                  </Button>
                </Link>
              )}
            </>
          )}
        </div>
      </div>

      {/* Super Admin Organization & Branch Administration Dashboard */}
      {user?.role === ROLES.SUPER_ADMIN ? (
        (() => {
          const activeBranches = branchesList.filter((b) => b.status === 'ACTIVE').length;
          const inactiveBranches = branchesList.length - activeBranches;
          const unassignedBranches = branchesList.filter((b) => !b.adminId && !b.managerId).length;
          const activeAdmins = branchAdminsList.filter((a) => a.status === 'ACTIVE').length;
          const inactiveAdmins = branchAdminsList.length - activeAdmins;

          return (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard
                  accent="violet"
                  title="Total Branches"
                  value={<AnimatedCounter value={counts.branches} />}
                  subtitle={`${activeBranches} active • ${inactiveBranches} inactive`}
                  icon={<MapPin className="h-5 w-5" />}
                />
                <StatCard
                  accent="cyan"
                  title="Branch Admins"
                  value={<AnimatedCounter value={branchAdminsList.length} />}
                  subtitle={`${activeAdmins} active • ${inactiveAdmins} inactive`}
                  icon={<ShieldCheck className="h-5 w-5" />}
                />
                <StatCard
                  accent="amber"
                  title="Unassigned Branches"
                  value={<AnimatedCounter value={unassignedBranches} />}
                  subtitle={unassignedBranches > 0 ? 'Needs Branch Admin assignment' : 'All branches covered'}
                  icon={<AlertTriangle className="h-5 w-5" />}
                />
                <StatCard
                  accent="emerald"
                  title="Organizations"
                  value={<AnimatedCounter value={counts.organizations} />}
                  subtitle="Multi-tenant isolation active"
                  icon={<Building2 className="h-5 w-5" />}
                />
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <Card>
                  <CardHeader
                    title="Recently Created Branches"
                    description="Branch directory and administrator assignment status"
                    action={
                      <Link to="/branches" className="text-sm font-semibold text-[#249D9B] hover:underline">
                        View all <ArrowRight className="inline h-3.5 w-3.5" />
                      </Link>
                    }
                  />
                  {branchesList.length === 0 ? (
                    <p className="py-8 text-center text-sm text-[#A9B7CA]">No branches created yet.</p>
                  ) : (
                    <div className="space-y-3">
                      {branchesList.slice(0, 6).map((b) => (
                        <div
                          key={b._id}
                          className="neu-elevated flex items-center justify-between rounded-2xl px-4 py-3"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-[15px] font-bold text-[#F4F7FC]">{b.name}</p>
                            <p className="text-xs font-medium text-[#A9B7CA]">
                              Code: {b.code} • {b.adminId || b.managerId ? 'Admin Assigned' : 'No Admin Assigned'}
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
                    title="Branch Admin Accounts"
                    description="Authorized branch administrators across your organization"
                    action={
                      <Link to="/employees" className="text-sm font-semibold text-[#38BDF8] hover:underline">
                        Manage <ArrowRight className="inline h-3.5 w-3.5" />
                      </Link>
                    }
                  />
                  {branchAdminsList.length === 0 ? (
                    <p className="py-8 text-center text-sm text-[#A9B7CA]">No Branch Admins created yet.</p>
                  ) : (
                    <div className="space-y-3">
                      {branchAdminsList.slice(0, 6).map((admin) => (
                        <div
                          key={admin._id}
                          className="neu-elevated flex items-center justify-between rounded-2xl px-4 py-3"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-[15px] font-bold text-[#F4F7FC]">{admin.fullName}</p>
                            <p className="truncate text-xs font-medium text-[#A9B7CA]">
                              {admin.email} • {admin.role.replace('_', ' ')}
                            </p>
                          </div>
                          <Badge variant={getStatusVariant(admin.status)}>{admin.status}</Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              </div>

              <Card>
                <CardHeader
                  title="Recent Administrative Activity"
                  description="Latest organization, branch, and account governance events"
                  action={
                    <Link to="/audit-logs" className="text-sm font-semibold text-[#9275F5] hover:underline">
                      Full audit trail <ArrowRight className="inline h-3.5 w-3.5" />
                    </Link>
                  }
                />
                {auditLogs.length === 0 ? (
                  <p className="py-6 text-center text-sm text-[#A9B7CA]">No administrative events recorded yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {auditLogs.slice(0, 8).map((log) => (
                      <div
                        key={log._id}
                        className="neu-elevated flex items-center justify-between rounded-2xl px-4 py-3 text-sm"
                      >
                        <div className="min-w-0">
                          <span className="font-bold text-[#F4F7FC]">{log.action}</span>
                          <span className="ml-2 text-[#A9B7CA]">{log.entityType || 'SYSTEM'}</span>
                        </div>
                        <span className="text-xs font-medium text-[#A9B7CA]">{formatDateTime(log.createdAt)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          );
        })()
      ) : (
        <>
      {/* KPI Grid Tailored to Role */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">

        {(user?.role === ROLES.BRANCH_ADMIN || user?.role === ROLES.BRANCH_MANAGER || user?.role === ROLES.TEAM_LEADER) && (
          <>
            <StatCard
              accent="violet"
              title={user.role === ROLES.TEAM_LEADER ? 'Team Members' : 'Branch Employees'}
              value={<AnimatedCounter value={counts.employees} />}
              subtitle={`${counts.teams} active teams`}
              sparkline={[4, 6, 5, 8, 9, Math.max(counts.employees, 1)]}
              icon={<Users className="h-5 w-5" />}
            />
            <StatCard
              accent="cyan"
              title="Scoped Leads"
              value={<AnimatedCounter value={counts.leads} />}
              subtitle={`${m?.convertedLeads ?? 0} converted (${m?.conversionRatePercent ?? 0}%)`}
              sparkline={[10, 14, 12, 18, 22, Math.max(counts.leads, 1)]}
              icon={<GitBranch className="h-5 w-5" />}
            />
            <StatCard
              accent="emerald"
              title="Completed Calls"
              value={<AnimatedCounter value={m?.completedCalls ?? 0} />}
              subtitle={`Avg duration ${formatDuration(m?.avgCallDurationSeconds)}`}
              sparkline={[3, 7, 6, 11, 9, Math.max(m?.completedCalls ?? 0, 1)]}
              icon={<PhoneCall className="h-5 w-5" />}
            />
            <StatCard
              accent="amber"
              title="Follow-up SLA"
              value={`${m?.followUpCompletionRatePercent ?? 0}%`}
              subtitle={`${m?.overdueFollowUps ?? 0} overdue`}
              sparkline={[65, 72, 70, 82, 88, Math.max(m?.followUpCompletionRatePercent ?? 0, 10)]}
              icon={<CalendarClock className="h-5 w-5" />}
            />
          </>
        )}

        {user?.role === ROLES.TELECALLER && (
          <>
            <StatCard
              accent="violet"
              title="My Assigned Leads"
              value={<AnimatedCounter value={m?.totalAssignedLeads ?? 0} />}
              subtitle={`${m?.interestedLeads ?? 0} interested`}
              icon={<GitBranch className="h-5 w-5" />}
            />
            <StatCard
              accent="cyan"
              title="Completed Calls"
              value={<AnimatedCounter value={m?.completedCalls ?? 0} />}
              subtitle={`${m?.answeredCalls ?? 0} answered total`}
              icon={<PhoneCall className="h-5 w-5" />}
            />
            <StatCard
              accent="amber"
              title="Pending Follow-ups"
              value={<AnimatedCounter value={followUps.filter((f) => f.status !== 'COMPLETED').length} />}
              subtitle={`${m?.overdueFollowUps ?? 0} overdue alerts`}
              icon={<CalendarClock className="h-5 w-5" />}
            />
            <StatCard
              accent="emerald"
              title="Personal Conversion"
              value={`${m?.conversionRatePercent ?? 0}%`}
              subtitle={`Talk time ${formatDuration(m?.totalTalkTimeSeconds)}`}
              icon={<TrendingUp className="h-5 w-5" />}
            />
          </>
        )}

        {user?.role === ROLES.EMPLOYEE && (
          <>
            <StatCard
              accent="violet"
              title="Assigned Tasks"
              value={<AnimatedCounter value={tasks.length} />}
              subtitle="Personal queue"
              icon={<CheckSquare className="h-5 w-5" />}
            />
            <StatCard
              accent="cyan"
              title="Unread Notifications"
              value={<AnimatedCounter value={notifications.filter((n) => !n.isRead).length} />}
              subtitle="Workspace updates"
              icon={<Bell className="h-5 w-5" />}
            />
            <StatCard
              accent="emerald"
              title="Completed Tasks"
              value={<AnimatedCounter value={tasks.filter((t) => t.status === 'COMPLETED').length} />}
              subtitle="Current view"
              icon={<Activity className="h-5 w-5" />}
            />
            <StatCard
              accent="pink"
              title="Availability"
              value={user.workStatus || 'AVAILABLE'}
              subtitle={user.designation || 'Employee Account'}
              icon={<Users className="h-5 w-5" />}
            />
          </>
        )}
      </div>

      {/* Main Analytics + Activity Panels */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader
            title={
              branchChartData.length > 0
                ? 'Branch Conversion & Call Volume'
                : 'Operational Performance Metrics'
            }
            description="Calculated directly from MongoDB leads, calls, and follow-ups (30-day window)"
            action={
              <Link to="/reports" className="text-sm font-semibold text-[#249D9B] hover:underline">
                Full reports →
              </Link>
            }
          />
          {(() => {
            const hasChartData = chartSource.some(
              (row) =>
                Number(row.Leads || 0) > 0 ||
                Number(row.Calls || 0) > 0 ||
                Number(row.Converted || 0) > 0
            );
            if (!hasChartData) {
              return (
                <div className="neu-inset flex h-64 flex-col items-center justify-center rounded-2xl px-4 text-center">
                  <TrendingUp className="mb-2.5 h-8 w-8 text-[#38BDF8]" />
                  <p className="text-base font-bold text-[#F4F7FC]">No call activity available for this period.</p>
                  <p className="mt-1 text-sm text-[#A9B7CA]">Charts populate automatically as leads and calls are logged.</p>
                </div>
              );
            }
            return (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4 }}
                className="space-y-4"
              >
                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartSource}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(169,183,202,0.14)" />
                      <XAxis dataKey="name" stroke="#A9B7CA" fontSize={13} />
                      <YAxis stroke="#A9B7CA" fontSize={13} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#111D30',
                          borderColor: 'rgba(169,183,202,0.2)',
                          borderRadius: '14px',
                          fontSize: '13px',
                          color: '#F4F7FC',
                        }}
                      />
                      <Bar dataKey="Leads" fill="#9275F5" radius={[8, 8, 8, 8]} />
                      <Bar dataKey="Calls" fill="#38BDF8" radius={[8, 8, 8, 8]} />
                      <Bar dataKey="Converted" fill="#23C6B7" radius={[8, 8, 8, 8]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="h-28 w-full border-t border-[#A9B7CA]/12 pt-3">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartSource}>
                      <defs>
                        <linearGradient id="icAreaCalls" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#38BDF8" stopOpacity={0.38} />
                          <stop offset="95%" stopColor="#38BDF8" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <XAxis dataKey="name" hide />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#111D30',
                          borderColor: 'rgba(169,183,202,0.2)',
                          borderRadius: '12px',
                          fontSize: '12px',
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="Calls"
                        stroke="#38BDF8"
                        strokeWidth={2.5}
                        fill="url(#icAreaCalls)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </motion.div>
            );
          })()}
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader
            title="Pipeline & Call Distribution"
            description="Live mix from scoped MongoDB records"
            action={
              <Link to="/notifications" className="text-sm font-semibold text-[#9275F5] hover:underline">
                Alerts ({notifications.filter((n) => !n.isRead).length})
              </Link>
            }
          />
          {(() => {
            const mixData = [
              { name: 'Leads', value: counts.leads || 0, color: '#9275F5' },
              { name: 'Calls', value: m?.totalCalls ?? recentCalls.length ?? 0, color: '#38BDF8' },
              { name: 'Converted', value: m?.convertedLeads ?? 0, color: '#23C6B7' },
              { name: 'Follow-ups', value: followUps.length, color: '#F5B94C' },
            ].filter((d) => d.value > 0);

            if (mixData.length === 0) {
              return (
                <div className="neu-inset flex h-64 flex-col items-center justify-center rounded-2xl px-4 text-center">
                  <Activity className="mb-2.5 h-8 w-8 text-[#9275F5]" />
                  <p className="text-base font-bold text-[#F4F7FC]">No activity mix yet</p>
                  <p className="mt-1 text-sm text-[#A9B7CA]">Distribution appears once leads, calls, or follow-ups exist.</p>
                </div>
              );
            }

            return (
              <div className="flex h-64 flex-col items-center justify-between">
                <div className="h-48 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={mixData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={52}
                        outerRadius={78}
                        paddingAngle={4}
                      >
                        {mixData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#111D30',
                          borderColor: 'rgba(169,183,202,0.2)',
                          borderRadius: '14px',
                          fontSize: '13px',
                          color: '#F4F7FC',
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex flex-wrap justify-center gap-3 text-xs font-medium">
                  {mixData.map((d) => (
                    <span key={d.name} className="inline-flex items-center gap-1.5 text-[#A9B7CA]">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: d.color }} />
                      {d.name}: <strong className="text-[#F4F7FC]">{d.value}</strong>
                    </span>
                  ))}
                </div>
              </div>
            );
          })()}
        </Card>
      </div>

      {/* Bottom Recent Activity Tables */}
      {user?.role !== ROLES.EMPLOYEE ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader
              title="Recent Calls"
              description="Simulated mock calls are clearly tagged"
              action={
                <Link to="/call-history" className="text-sm font-semibold text-[#38BDF8] hover:underline">
                  Call history
                </Link>
              }
            />
            {recentCalls.length === 0 ? (
              <p className="py-6 text-center text-sm text-[#A9B7CA]">No calls recorded yet.</p>
            ) : (
              <div className="space-y-2.5">
                {recentCalls.map((c) => (
                  <div
                    key={c._id}
                    className="neu-elevated flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-bold text-[#F4F7FC]">
                        {typeof c.customerId === 'object' && c.customerId ? c.customerId.name : c.customerNumber}
                      </p>
                      <p className="text-xs font-medium text-[#A9B7CA]">
                        {c.callCode} • {formatDateTime(c.createdAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {c.isSimulated && <Badge variant="amber">MOCK</Badge>}
                      <Badge variant={getStatusVariant(c.status)}>{c.status}</Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card>
            <CardHeader
              title="Active Leads"
              description="Most recent leads in your authorized scope"
              action={
                <Link to="/leads" className="text-sm font-semibold text-[#9275F5] hover:underline">
                  All leads
                </Link>
              }
            />
            {recentLeads.length === 0 ? (
              <p className="py-6 text-center text-sm text-[#A9B7CA]">No leads available yet.</p>
            ) : (
              <div className="space-y-2.5">
                {recentLeads.map((l) => (
                  <div
                    key={l._id}
                    className="neu-elevated flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-bold text-[#F4F7FC]">{l.title}</p>
                      <p className="text-xs font-medium text-[#A9B7CA]">
                        {l.leadCode} • Priority: {l.priority}
                      </p>
                    </div>
                    <Badge variant={getStatusVariant(l.status)}>{l.status}</Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      ) : (
        <Card>
          <CardHeader title="My Tasks" description="Tasks assigned to you" />
          {tasks.length === 0 ? (
            <p className="py-6 text-center text-sm text-[#A9B7CA]">No assigned tasks.</p>
          ) : (
            <div className="space-y-2.5">
              {tasks.map((t) => (
                <div
                  key={t._id}
                  className="neu-elevated flex items-center justify-between rounded-2xl px-4 py-3 text-sm"
                >
                  <div>
                    <p className="font-bold text-[#F4F7FC]">{t.title}</p>
                    <p className="text-xs font-medium text-[#A9B7CA]">Due {formatDateTime(t.dueDate)}</p>
                  </div>
                  <Badge variant={getStatusVariant(t.status)}>{t.status}</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}
        </>
      )}
    </div>
  );
};
