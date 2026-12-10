import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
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
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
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
import { StatCard } from '../../components/common/StatCard';
import { ROLES } from '../../constants/enums';
import { useAuth } from '../../contexts/AuthContext';
import { analyticsService, type AnalyticsDashboardResponse } from '../../services/analytics/analyticsService';
import { normalizeApiError } from '../../services/api/error';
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
import type { CallRecord, FollowUpRecord, Lead, NotificationRecord, TaskRecord } from '../../types/api';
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
      const isMgmt = [ROLES.SUPER_ADMIN, ROLES.BRANCH_MANAGER, ROLES.TEAM_LEADER].includes(
        user.role as typeof ROLES.SUPER_ADMIN
      );
      const isOps = user.role !== ROLES.EMPLOYEE;

      const [myRes, taskRes, notifRes] = await Promise.all([
        analyticsService.getMyDashboard({ period: 'MONTHLY', includeSimulated: 'true' }),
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
          analyticsService.getManagementOverview({ period: 'MONTHLY', includeSimulated: 'true' }),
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

        if (user.role === ROLES.SUPER_ADMIN) {
          const orgRes = await organizationService.list({ limit: 1 });
          setCounts((prev) => ({ ...prev, organizations: orgRes.meta.total }));
        }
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

  return (
    <div className="space-y-6">
      {error && <ErrorBanner message={error} onRetry={loadDashboard} />}

      {/* Role Context Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-[#20E58B]">
            {user?.role.replace('_', ' ')} Workspace
          </p>
          <h2 className="mt-0.5 font-display text-xl font-bold text-[#F5F8F6]">
            Welcome back, {user?.fullName}
          </h2>
        </div>
        <div className="flex flex-wrap gap-2.5">
          {user?.role !== ROLES.EMPLOYEE && (
            <Link to="/calls">
              <Button size="sm" leftIcon={<PhoneCall className="h-3.5 w-3.5" />}>
                Open Dialer
              </Button>
            </Link>
          )}
          <Link to="/tasks">
            <Button variant="secondary" size="sm" leftIcon={<CheckSquare className="h-3.5 w-3.5" />}>
              My Tasks ({tasks.length})
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Grid Tailored to Role */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {user?.role === ROLES.SUPER_ADMIN && (
          <>
            <StatCard
              highlight
              title="Organizations"
              value={counts.organizations}
              subtitle="Tenant isolation active"
              icon={<Building2 className="h-5 w-5" />}
            />
            <StatCard
              title="Branches"
              value={counts.branches}
              subtitle={`${counts.teams} active teams`}
              icon={<MapPin className="h-5 w-5" />}
            />
            <StatCard
              title="Employees"
              value={counts.employees}
              subtitle={`${counts.customers} customers managed`}
              icon={<Users className="h-5 w-5" />}
            />
            <StatCard
              title="Org Conversion Rate"
              value={`${m?.conversionRatePercent ?? 0}%`}
              subtitle={`${m?.convertedLeads ?? 0} converted / ${m?.totalAssignedLeads ?? 0} leads`}
              icon={<TrendingUp className="h-5 w-5" />}
            />
          </>
        )}

        {(user?.role === ROLES.BRANCH_MANAGER || user?.role === ROLES.TEAM_LEADER) && (
          <>
            <StatCard
              highlight
              title={user.role === ROLES.TEAM_LEADER ? 'Team Members' : 'Branch Employees'}
              value={counts.employees}
              subtitle={`${counts.teams} active teams`}
              icon={<Users className="h-5 w-5" />}
            />
            <StatCard
              title="Scoped Leads"
              value={counts.leads}
              subtitle={`${m?.convertedLeads ?? 0} converted (${m?.conversionRatePercent ?? 0}%)`}
              icon={<GitBranch className="h-5 w-5" />}
            />
            <StatCard
              title="Completed Calls"
              value={m?.completedCalls ?? 0}
              subtitle={`Avg duration ${formatDuration(m?.avgCallDurationSeconds)}`}
              icon={<PhoneCall className="h-5 w-5" />}
            />
            <StatCard
              title="Follow-up SLA"
              value={`${m?.followUpCompletionRatePercent ?? 0}%`}
              subtitle={`${m?.overdueFollowUps ?? 0} overdue`}
              icon={<CalendarClock className="h-5 w-5" />}
            />
          </>
        )}

        {user?.role === ROLES.TELECALLER && (
          <>
            <StatCard
              highlight
              title="My Assigned Leads"
              value={m?.totalAssignedLeads ?? 0}
              subtitle={`${m?.interestedLeads ?? 0} interested`}
              icon={<GitBranch className="h-5 w-5" />}
            />
            <StatCard
              title="Completed Calls"
              value={m?.completedCalls ?? 0}
              subtitle={`${m?.answeredCalls ?? 0} answered total`}
              icon={<PhoneCall className="h-5 w-5" />}
            />
            <StatCard
              title="Pending Follow-ups"
              value={followUps.filter((f) => f.status !== 'COMPLETED').length}
              subtitle={`${m?.overdueFollowUps ?? 0} overdue alerts`}
              icon={<CalendarClock className="h-5 w-5" />}
            />
            <StatCard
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
              highlight
              title="Assigned Tasks"
              value={tasks.length}
              subtitle="Personal queue"
              icon={<CheckSquare className="h-5 w-5" />}
            />
            <StatCard
              title="Unread Notifications"
              value={notifications.filter((n) => !n.isRead).length}
              subtitle="Workspace updates"
              icon={<Bell className="h-5 w-5" />}
            />
            <StatCard
              title="Completed Tasks"
              value={tasks.filter((t) => t.status === 'COMPLETED').length}
              subtitle="Current view"
              icon={<Activity className="h-5 w-5" />}
            />
            <StatCard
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
              <Link to="/analytics" className="text-xs font-medium text-[#20E58B] hover:underline">
                Full analytics →
              </Link>
            }
          />
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartSource}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="name" stroke="#9BAAA2" fontSize={12} />
                <YAxis stroke="#9BAAA2" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#101714',
                    borderColor: 'rgba(255,255,255,0.1)',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="Leads" fill="#1E6B4B" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Calls" fill="#00C878" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Converted" fill="#20E58B" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader
            title="Notifications & Due Items"
            description="Latest operational updates"
            action={
              <Link to="/notifications" className="text-xs font-medium text-[#20E58B] hover:underline">
                View all
              </Link>
            }
          />
          {notifications.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#9BAAA2]">No notifications yet.</p>
          ) : (
            <div className="space-y-2.5">
              {notifications.map((n) => (
                <div
                  key={n._id}
                  className="flex items-start gap-3 rounded-xl border border-white/[0.06] bg-[#0B100E] p-3"
                >
                  <span
                    className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                      n.isRead ? 'bg-white/20' : 'bg-[#20E58B]'
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-[#F5F8F6]">{n.title}</p>
                    <p className="mt-0.5 line-clamp-2 text-[11px] text-[#9BAAA2]">{n.message}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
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
                <Link to="/call-history" className="text-xs text-[#20E58B] hover:underline">
                  Call history
                </Link>
              }
            />
            {recentCalls.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#9BAAA2]">No calls recorded yet.</p>
            ) : (
              <div className="space-y-2.5">
                {recentCalls.map((c) => (
                  <div
                    key={c._id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-[#0B100E] px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[#F5F8F6]">
                        {typeof c.customerId === 'object' && c.customerId ? c.customerId.name : c.customerNumber}
                      </p>
                      <p className="text-[11px] text-[#9BAAA2]">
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
                <Link to="/leads" className="text-xs text-[#20E58B] hover:underline">
                  All leads
                </Link>
              }
            />
            {recentLeads.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#9BAAA2]">No leads available yet.</p>
            ) : (
              <div className="space-y-2.5">
                {recentLeads.map((l) => (
                  <div
                    key={l._id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-[#0B100E] px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[#F5F8F6]">{l.title}</p>
                      <p className="text-[11px] text-[#9BAAA2]">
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
            <p className="py-6 text-center text-xs text-[#9BAAA2]">No assigned tasks.</p>
          ) : (
            <div className="space-y-2">
              {tasks.map((t) => (
                <div
                  key={t._id}
                  className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-[#0B100E] px-4 py-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#F5F8F6]">{t.title}</p>
                    <p className="text-[#9BAAA2]">Due {formatDateTime(t.dueDate)}</p>
                  </div>
                  <Badge variant={getStatusVariant(t.status)}>{t.status}</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}
    </div>
  );
};
