import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Bell,
  CalendarClock,
  CheckCircle2,
  CheckSquare,
  FileSpreadsheet,
  GitBranch,
  MapPin,
  PhoneCall,
  Plus,
  Radio,
  ShieldAlert,
  Sparkles,
  UserCheck,
  UserCircle,
  Users,
  UsersRound,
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
import { canEmployeeMakeCalls } from '../../constants/permissions';
import { useAuth } from '../../contexts/AuthContext';
import { normalizeApiError } from '../../services/api/error';
import { auditService } from '../../services/audit/auditService';
import { branchService } from '../../services/branches/branchService';
import { callService } from '../../services/calls/callService';
import { employeeService } from '../../services/employees/employeeService';
import { followupService } from '../../services/followups/followupService';
import { leadService } from '../../services/leads/leadService';
import { notificationService } from '../../services/notifications/notificationService';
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
  Team,
} from '../../types/api';
import { formatDateTime, formatRoleDisplayName } from '../../utils/format';

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [branches, setBranches] = useState<Branch[]>([]);
  const [employees, setEmployees] = useState<AuthUser[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [calls, setCalls] = useState<CallRecord[]>([]);
  const [followUps, setFollowUps] = useState<FollowUpRecord[]>([]);
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);

  const loadDashboard = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);

    try {
      if (user.role === ROLES.SUPER_ADMIN) {
        const [brRes, empRes, teamRes, leadRes, callRes, auditRes] = await Promise.all([
          branchService.list({ limit: 50 }).catch(() => ({ branches: [] as Branch[] })),
          employeeService.list({ limit: 100 }).catch(() => ({ employees: [] as AuthUser[] })),
          teamService.list({ limit: 50 }).catch(() => ({ teams: [] as Team[] })),
          leadService.list({ limit: 100 }).catch(() => ({ leads: [] as Lead[] })),
          callService.list({ limit: 100 }).catch(() => ({ calls: [] as CallRecord[] })),
          auditService.list({ limit: 8 }).catch(() => ({ logs: [] as AuditLogRecord[] })),
        ]);
        setBranches(brRes.branches || []);
        setEmployees(empRes.employees || []);
        setTeams(teamRes.teams || []);
        setLeads(leadRes.leads || []);
        setCalls(callRes.calls || []);
        setAuditLogs(auditRes.logs || []);
      } else if (user.role === ROLES.BRANCH_ADMIN || user.role === ROLES.BRANCH_MANAGER) {
        const [empRes, teamRes, leadRes, callRes, fuRes] = await Promise.all([
          employeeService.list({ limit: 100 }).catch(() => ({ employees: [] as AuthUser[] })),
          teamService.list({ limit: 50 }).catch(() => ({ teams: [] as Team[] })),
          leadService.list({ limit: 100 }).catch(() => ({ leads: [] as Lead[] })),
          callService.list({ limit: 100 }).catch(() => ({ calls: [] as CallRecord[] })),
          followupService.list({ limit: 100 }).catch(() => ({ followUps: [] as FollowUpRecord[] })),
        ]);
        setEmployees(empRes.employees || []);
        setTeams(teamRes.teams || []);
        setLeads(leadRes.leads || []);
        setCalls(callRes.calls || []);
        setFollowUps(fuRes.followUps || []);
      } else if (user.role === ROLES.TEAM_LEADER) {
        const [empRes, teamRes, leadRes, callRes, fuRes] = await Promise.all([
          employeeService.list({ limit: 50 }).catch(() => ({ employees: [] as AuthUser[] })),
          teamService.list({ limit: 20 }).catch(() => ({ teams: [] as Team[] })),
          leadService.list({ limit: 100 }).catch(() => ({ leads: [] as Lead[] })),
          callService.list({ limit: 100 }).catch(() => ({ calls: [] as CallRecord[] })),
          followupService.list({ limit: 100 }).catch(() => ({ followUps: [] as FollowUpRecord[] })),
        ]);
        setEmployees(empRes.employees || []);
        setTeams(teamRes.teams || []);
        setLeads(leadRes.leads || []);
        setCalls(callRes.calls || []);
        setFollowUps(fuRes.followUps || []);
      } else if (user.role === ROLES.TELECALLER) {
        const [leadRes, callRes, fuRes] = await Promise.all([
          leadService.list({ limit: 100 }).catch(() => ({ leads: [] as Lead[] })),
          callService.list({ limit: 100 }).catch(() => ({ calls: [] as CallRecord[] })),
          followupService.list({ limit: 100 }).catch(() => ({ followUps: [] as FollowUpRecord[] })),
        ]);
        setLeads(leadRes.leads || []);
        setCalls(callRes.calls || []);
        setFollowUps(fuRes.followUps || []);
      } else {
        const [taskRes, notifRes] = await Promise.all([
          taskService.list({ limit: 50 }).catch(() => ({ tasks: [] as TaskRecord[] })),
          notificationService.list({ limit: 10 }).catch(() => ({ notifications: [] as NotificationRecord[] })),
        ]);
        setTasks(taskRes.tasks || []);
        setNotifications(notifRes.notifications || []);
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

  if (loading) {
    return <PageSkeleton />;
  }

  // ============================================================================
  // 1. SUPER ADMIN DASHBOARD — Organization Governance
  // ============================================================================
  if (user?.role === ROLES.SUPER_ADMIN) {
    const convertedLeads = leads.filter((l) => l.status === 'CONVERTED').length;
    const conversionRate = leads.length > 0 ? Math.round((convertedLeads / leads.length) * 100) : 0;
    const activeBranches = branches.filter((b) => b.status === 'ACTIVE').length;
    const branchAdminsCount = employees.filter((e) => e.role === ROLES.BRANCH_ADMIN).length;

    return (
      <div className="space-y-6">
        {error && <ErrorBanner message={error} onRetry={() => void loadDashboard()} />}

        <div className="neu-banner relative overflow-hidden rounded-3xl p-6 text-white sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#22D3EE]">
                Organization Governance • {user.organizationName || 'Enterprise Workspace'}
              </p>
              <h2 className="mt-1 font-display text-2xl font-extrabold text-white">
                Organization Overview
              </h2>
              <p className="mt-1 text-sm text-[#CBD5E1]">
                Monitor multi-branch performance, appoint Branch Admins, configure central telephony, and review audit trails.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link to="/branches">
                <Button size="pill">
                  <Plus className="h-4 w-4" /> Manage Branches
                </Button>
              </Link>
              <Link to="/branch-admins">
                <Button variant="secondary" size="pill">
                  <UserCheck className="h-4 w-4" /> Branch Admins ({branchAdminsCount})
                </Button>
              </Link>
              <Link to="/telephony-config">
                <Button variant="secondary" size="pill">
                  <Radio className="h-4 w-4" /> Telephony Config
                </Button>
              </Link>
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <StatCard title="Total Branches" value={<AnimatedCounter value={branches.length} />} subtitle={`${activeBranches} active`} icon={<MapPin className="h-5 w-5" />} accent="blue" />
          <StatCard title="Total Employees" value={<AnimatedCounter value={employees.length} />} subtitle={`${branchAdminsCount} branch admins`} icon={<Users className="h-5 w-5" />} accent="cyan" />
          <StatCard title="Total Teams" value={<AnimatedCounter value={teams.length} />} subtitle="Across organization" icon={<UsersRound className="h-5 w-5" />} accent="violet" />
          <StatCard title="Total Leads" value={<AnimatedCounter value={leads.length} />} subtitle={`${convertedLeads} converted`} icon={<GitBranch className="h-5 w-5" />} accent="amber" />
          <StatCard title="Total Calls" value={<AnimatedCounter value={calls.length} />} subtitle="Org-wide log" icon={<PhoneCall className="h-5 w-5" />} accent="cyan" />
          <StatCard title="Conversion Rate" value={`${conversionRate}%`} subtitle="Lead to converted" icon={<BarChart3 className="h-5 w-5" />} accent="emerald" />
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader
              title="Branch Comparison"
              description="Operational footprint across all registered branches"
              action={
                <Link to="/branches" className="text-xs font-bold text-[#2563EB] hover:underline">
                  Manage all →
                </Link>
              }
            />
            {branches.length === 0 ? (
              <EmptyState
                icon={<MapPin className="h-6 w-6" />}
                title="No branches created yet"
                description="Create your first branch to organize employees and assign Branch Admins."
                action={<Link to="/branches"><Button size="sm">Create Branch</Button></Link>}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-white/60 text-xs uppercase text-[#334155]">
                      <th className="py-2.5 pr-3">Branch</th>
                      <th className="py-2.5 pr-3">Code</th>
                      <th className="py-2.5 pr-3">City</th>
                      <th className="py-2.5 pr-3">Leads</th>
                      <th className="py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/40">
                    {branches.map((branch) => {
                      const branchLeadCount = leads.filter(
                        (l) => String(l.branchId) === String(branch._id)
                      ).length;
                      return (
                        <tr key={branch._id}>
                          <td className="py-3 pr-3 font-semibold text-[#0F172A]">{branch.name}</td>
                          <td className="py-3 pr-3 font-mono text-xs text-[#334155]">{branch.code}</td>
                          <td className="py-3 pr-3 text-[#334155]">{branch.address?.city || '—'}</td>
                          <td className="py-3 pr-3 font-semibold text-[#0F172A]">{branchLeadCount}</td>
                          <td className="py-3">
                            <Badge variant={getStatusVariant(branch.status)}>{branch.status}</Badge>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader
              title="Recent Organization Activity"
              description="Latest governance and security events"
              action={
                <Link to="/audit-logs" className="text-xs font-bold text-[#2563EB] hover:underline">
                  Audit logs →
                </Link>
              }
            />
            {auditLogs.length === 0 ? (
              <EmptyState
                icon={<ShieldAlert className="h-6 w-6" />}
                title="No audit events recorded"
                description="Security events, branch updates, and role changes appear here."
              />
            ) : (
              <div className="space-y-3">
                {auditLogs.slice(0, 6).map((log) => {
                  const actorName =
                    typeof log.actorId === 'object' && log.actorId
                      ? log.actorId.email || log.actorId.fullName
                      : log.actorRole || 'System';
                  return (
                    <div
                      key={log._id}
                      className="neu-inset flex items-center justify-between gap-3 rounded-2xl p-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#0F172A]">
                          {log.action.replace(/_/g, ' ')}
                        </p>
                        <p className="truncate text-xs text-[#334155]">
                          {actorName} • {formatDateTime(log.createdAt)}
                        </p>
                      </div>
                      <Badge variant="sky">{log.entityType}</Badge>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      </div>
    );
  }

  // ============================================================================
  // 2. BRANCH ADMIN DASHBOARD — Single Branch Administration
  // ============================================================================
  if (user?.role === ROLES.BRANCH_ADMIN) {
    const pendingFollowUps = followUps.filter((f) => f.status === 'PENDING' || f.status === 'OVERDUE');
    const convertedLeads = leads.filter((l) => l.status === 'CONVERTED').length;
    const conversionRate = leads.length > 0 ? Math.round((convertedLeads / leads.length) * 100) : 0;

    return (
      <div className="space-y-6">
        {error && <ErrorBanner message={error} onRetry={() => void loadDashboard()} />}

        <div className="neu-banner relative overflow-hidden rounded-3xl p-6 text-white sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#22D3EE]">
                Branch Administration • {user.branchName || user.branchCode || 'Assigned Branch'}
              </p>
              <h2 className="mt-1 font-display text-2xl font-extrabold text-white">
                Branch Admin Workspace
              </h2>
              <p className="mt-1 text-sm text-[#CBD5E1]">
                Manage branch staff, configure teams, assign leads, and monitor follow-up execution.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link to="/employees">
                <Button size="pill">
                  <Users className="h-4 w-4" /> My Employees
                </Button>
              </Link>
              <Link to="/teams">
                <Button variant="secondary" size="pill">
                  <UsersRound className="h-4 w-4" /> Team Management
                </Button>
              </Link>
              <Link to="/reports">
                <Button variant="secondary" size="pill">
                  <FileSpreadsheet className="h-4 w-4" /> Branch Reports
                </Button>
              </Link>
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <StatCard title="Branch Employees" value={<AnimatedCounter value={employees.length} />} icon={<Users className="h-5 w-5" />} accent="blue" />
          <StatCard title="Active Teams" value={<AnimatedCounter value={teams.length} />} icon={<UsersRound className="h-5 w-5" />} accent="violet" />
          <StatCard title="Branch Leads" value={<AnimatedCounter value={leads.length} />} subtitle={`${convertedLeads} converted`} icon={<GitBranch className="h-5 w-5" />} accent="amber" />
          <StatCard title="Branch Calls" value={<AnimatedCounter value={calls.length} />} icon={<PhoneCall className="h-5 w-5" />} accent="cyan" />
          <StatCard title="Pending Follow-ups" value={<AnimatedCounter value={pendingFollowUps.length} />} icon={<CalendarClock className="h-5 w-5" />} accent="rose" />
          <StatCard title="Conversion Rate" value={`${conversionRate}%`} icon={<BarChart3 className="h-5 w-5" />} accent="emerald" />
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-6">
            <CardHeader
              title="Team Performance"
              description="Teams configured within your assigned branch"
              action={
                <Link to="/teams" className="text-xs font-bold text-[#2563EB] hover:underline">
                  Manage teams →
                </Link>
              }
            />
            {teams.length === 0 ? (
              <EmptyState icon={<UsersRound className="h-6 w-6" />} title="No teams yet" description="Create teams and assign team leaders." />
            ) : (
              <div className="space-y-3">
                {teams.map((team) => {
                  const leader =
                    typeof team.teamLeaderId === 'object' && team.teamLeaderId
                      ? team.teamLeaderId.fullName
                      : 'Unassigned';
                  return (
                    <div key={team._id} className="neu-inset flex items-center justify-between gap-3 rounded-2xl p-3.5">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-[#0F172A]">{team.name}</p>
                        <p className="text-xs text-[#334155]">
                          {team.code} • Lead: {leader}
                        </p>
                      </div>
                      <Badge variant={getStatusVariant(team.status)}>{team.status}</Badge>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          <Card className="lg:col-span-6">
            <CardHeader
              title="Recent Branch Activities"
              description="Latest branch calls and follow-up queue"
              action={
                <Link to="/call-history" className="text-xs font-bold text-[#2563EB] hover:underline">
                  Call history →
                </Link>
              }
            />
            {calls.length === 0 ? (
              <EmptyState icon={<PhoneCall className="h-6 w-6" />} title="No branch calls yet" description="Call logs appear here once telecallers initiate calls." />
            ) : (
              <div className="space-y-3">
                {calls.slice(0, 5).map((c) => (
                  <div key={c._id} className="neu-inset flex items-center justify-between gap-3 rounded-2xl p-3.5">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[#0F172A]">{(typeof c.customerId === 'object' && c.customerId?.name) || c.calleeExtension || c.callCode}</p>
                      <p className="text-xs text-[#334155]">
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
  }

  // ============================================================================
  // 3. BRANCH MANAGER DASHBOARD — Operations, Distribution & Productivity
  // ============================================================================
  if (user?.role === ROLES.BRANCH_MANAGER) {
    const assignedLeadsCount = leads.filter((l) => Boolean(l.assignedTo)).length;
    const unassignedLeadsCount = leads.length - assignedLeadsCount;
    const completedFu = followUps.filter((f) => f.status === 'COMPLETED').length;
    const fuCompletionRate =
      followUps.length > 0 ? Math.round((completedFu / followUps.length) * 100) : 0;
    const connectedCalls = calls.filter((c) => c.status === 'CONNECTED' || c.status === 'COMPLETED').length;

    return (
      <div className="space-y-6">
        {error && <ErrorBanner message={error} onRetry={() => void loadDashboard()} />}

        <div className="neu-banner relative overflow-hidden rounded-3xl p-6 text-white sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#22D3EE]">
                Branch Manager Operations • {user.branchName || user.branchCode || 'Assigned Branch'}
              </p>
              <h2 className="mt-1 font-display text-2xl font-extrabold text-white">
                Branch Productivity & Lead Distribution
              </h2>
              <p className="mt-1 text-sm text-[#CBD5E1]">
                Balance telecaller workloads, oversee lead distribution, and track branch follow-up completion.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link to="/leads">
                <Button size="pill">
                  <GitBranch className="h-4 w-4" /> Distribute Leads
                </Button>
              </Link>
              <Link to="/analytics">
                <Button variant="secondary" size="pill">
                  <BarChart3 className="h-4 w-4" /> Branch Analytics
                </Button>
              </Link>
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <StatCard title="Active Teams" value={<AnimatedCounter value={teams.length} />} icon={<UsersRound className="h-5 w-5" />} accent="violet" />
          <StatCard title="Assigned Leads" value={<AnimatedCounter value={assignedLeadsCount} />} subtitle={`${unassignedLeadsCount} unassigned`} icon={<GitBranch className="h-5 w-5" />} accent="blue" />
          <StatCard title="Call Activity" value={<AnimatedCounter value={calls.length} />} subtitle={`${connectedCalls} connected`} icon={<PhoneCall className="h-5 w-5" />} accent="cyan" />
          <StatCard title="Follow-up Completion" value={`${fuCompletionRate}%`} subtitle={`${completedFu} / ${followUps.length} completed`} icon={<CheckCircle2 className="h-5 w-5" />} accent="emerald" />
          <StatCard title="Active Staff" value={<AnimatedCounter value={employees.length} />} icon={<Users className="h-5 w-5" />} accent="amber" />
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader
              title="Employee Productivity & Workload"
              description="Current lead capacity and availability across branch staff"
              action={
                <Link to="/employees" className="text-xs font-bold text-[#2563EB] hover:underline">
                  Full directory →
                </Link>
              }
            />
            {employees.length === 0 ? (
              <EmptyState icon={<Users className="h-6 w-6" />} title="No employees found" description="Staff members in your branch appear here." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-white/60 text-xs uppercase text-[#334155]">
                      <th className="py-2 pr-3">Employee</th>
                      <th className="py-2 pr-3">Role</th>
                      <th className="py-2 pr-3">Active Leads</th>
                      <th className="py-2">Work Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/40">
                    {employees.slice(0, 8).map((emp) => (
                      <tr key={emp.id}>
                        <td className="py-2.5 pr-3 font-semibold text-[#0F172A]">{emp.fullName}</td>
                        <td className="py-2.5 pr-3 text-xs text-[#334155]">{formatRoleDisplayName(emp.role)}</td>
                        <td className="py-2.5 pr-3 font-mono text-xs text-[#0F172A]">
                          {emp.activeLeadCount ?? 0} / {emp.maxLeadCapacity ?? 50}
                        </td>
                        <td className="py-2.5">
                          <Badge variant={getStatusVariant(emp.workStatus || emp.status)}>
                            {emp.workStatus || emp.status}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader title="Lead Distribution Breakdown" description="Pipeline health across stages" />
            <div className="space-y-3">
              {['NEW', 'CONTACTED', 'QUALIFIED', 'FOLLOW_UP', 'CONVERTED', 'LOST'].map((st) => {
                const count = leads.filter((l) => l.status === st).length;
                const pct = leads.length > 0 ? Math.round((count / leads.length) * 100) : 0;
                return (
                  <div key={st} className="neu-inset rounded-2xl p-3">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-[#0F172A]">{st.replace(/_/g, ' ')}</span>
                      <span className="text-[#334155]">
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/40">
                      <div className="h-full rounded-full bg-[#3B6FF5]" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      </div>
    );
  }

  // ============================================================================
  // 4. TEAM LEADER DASHBOARD — Team Supervision & Callback Monitoring
  // ============================================================================
  if (user?.role === ROLES.TEAM_LEADER) {
    const pendingLeads = leads.filter((l) => l.status === 'NEW' || l.status === 'FOLLOW_UP').length;
    const interestedLeads = leads.filter((l) => l.status === 'INTERESTED' || l.status === 'QUALIFIED').length;
    const callbackRequests = followUps.filter((f) => f.status === 'PENDING').length;
    const overdueFollowUps = followUps.filter(
      (f) => f.status === 'OVERDUE' || (f.status === 'PENDING' && new Date(f.scheduledAt) < new Date())
    );
    const telecallers = employees.filter((e) => e.role === ROLES.TELECALLER);

    return (
      <div className="space-y-6">
        {error && <ErrorBanner message={error} onRetry={() => void loadDashboard()} />}

        <div className="neu-banner relative overflow-hidden rounded-3xl p-6 text-white sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#22D3EE]">
                Team Supervision • {teams[0]?.name || user.branchName || 'Assigned Team'}
              </p>
              <h2 className="mt-1 font-display text-2xl font-extrabold text-white">
                Team Leader Overview
              </h2>
              <p className="mt-1 text-sm text-[#CBD5E1]">
                Track telecaller capacity, distribute team leads, monitor callbacks, and clear overdue follow-ups.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link to="/leads">
                <Button size="pill">
                  <GitBranch className="h-4 w-4" /> Assign Team Leads
                </Button>
              </Link>
              <Link to="/follow-ups">
                <Button variant="secondary" size="pill">
                  <CalendarClock className="h-4 w-4" /> Follow-up Monitoring
                </Button>
              </Link>
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
          <StatCard title="Team Members" value={<AnimatedCounter value={telecallers.length || employees.length} />} icon={<UsersRound className="h-5 w-5" />} accent="violet" />
          <StatCard title="Assigned Leads" value={<AnimatedCounter value={leads.length} />} icon={<GitBranch className="h-5 w-5" />} accent="blue" />
          <StatCard title="Leads Pending" value={<AnimatedCounter value={pendingLeads} />} icon={<Sparkles className="h-5 w-5" />} accent="amber" />
          <StatCard title="Calls Completed" value={<AnimatedCounter value={calls.filter((c) => c.status === 'COMPLETED').length} />} icon={<PhoneCall className="h-5 w-5" />} accent="cyan" />
          <StatCard title="Interested" value={<AnimatedCounter value={interestedLeads} />} icon={<CheckCircle2 className="h-5 w-5" />} accent="emerald" />
          <StatCard title="Callbacks" value={<AnimatedCounter value={callbackRequests} />} icon={<CalendarClock className="h-5 w-5" />} accent="blue" />
          <StatCard title="Overdue" value={<AnimatedCounter value={overdueFollowUps.length} />} icon={<AlertTriangle className="h-5 w-5" />} accent="rose" />
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader
              title="Individual Telecaller Performance"
              description="Live workload and calling readiness of your team"
              action={
                <Link to="/teams" className="text-xs font-bold text-[#2563EB] hover:underline">
                  My team →
                </Link>
              }
            />
            {(telecallers.length > 0 ? telecallers : employees).length === 0 ? (
              <EmptyState icon={<Users className="h-6 w-6" />} title="No team members assigned" description="Assigned telecallers appear here." />
            ) : (
              <div className="space-y-3">
                {(telecallers.length > 0 ? telecallers : employees).map((member) => {
                  const memberCalls = calls.filter((c) => {
                    const callerId = typeof c.callerId === 'object' ? c.callerId?._id : c.callerId;
                    return callerId === member.id;
                  }).length;
                  return (
                    <div key={member.id} className="neu-inset flex items-center justify-between gap-3 rounded-2xl p-3.5">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-[#0F172A]">{member.fullName}</p>
                        <p className="text-xs text-[#334155]">
                          Leads: {member.activeLeadCount ?? 0}/{member.maxLeadCapacity ?? 40} • Calls: {memberCalls}
                        </p>
                      </div>
                      <Badge variant={getStatusVariant(member.workStatus || member.status)}>
                        {member.workStatus || member.status}
                      </Badge>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader
              title="Pending & Overdue Callbacks"
              description="Follow-ups requiring team attention"
              action={
                <Link to="/follow-ups" className="text-xs font-bold text-[#2563EB] hover:underline">
                  Open queue →
                </Link>
              }
            />
            {followUps.length === 0 ? (
              <EmptyState icon={<CalendarClock className="h-6 w-6" />} title="No callbacks scheduled" description="Team follow-ups appear here." />
            ) : (
              <div className="space-y-3">
                {followUps.slice(0, 5).map((fu) => (
                  <div key={fu._id} className="neu-inset flex items-center justify-between gap-3 rounded-2xl p-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#0F172A]">
                        {fu.leadId && typeof fu.leadId === 'object' ? fu.leadId.title : 'Follow-up Callback'}
                      </p>
                      <p className="text-xs text-[#334155]">{formatDateTime(fu.scheduledAt)}</p>
                    </div>
                    <Badge variant={getStatusVariant(fu.status)}>{fu.status}</Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    );
  }

  // ============================================================================
  // 5. TELECALLER DASHBOARD — Daily Calling & Follow-Up Workspace
  // ============================================================================
  if (user?.role === ROLES.TELECALLER) {
    const now = new Date();
    const todayStr = now.toDateString();
    const todaysCalls = calls.filter((c) => new Date(c.createdAt).toDateString() === todayStr).length;
    const connectedCalls = calls.filter((c) => c.status === 'CONNECTED' || c.status === 'COMPLETED').length;
    const pendingFu = followUps.filter((f) => f.status === 'PENDING');
    const overdueFu = followUps.filter(
      (f) => f.status === 'OVERDUE' || (f.status === 'PENDING' && new Date(f.scheduledAt) < now)
    );
    const interestedLeads = leads.filter((l) => l.status === 'INTERESTED' || l.status === 'QUALIFIED').length;

    const nextActions = [
      ...overdueFu.slice(0, 3).map((fu) => ({
        id: `fu-${fu._id}`,
        customerName:
          (typeof fu.customerId === 'object' && fu.customerId?.name) ||
          (typeof fu.leadId === 'object' && fu.leadId?.title) ||
          'Customer Follow-up',
        phone: (typeof fu.customerId === 'object' && fu.customerId?.primaryPhone) || '',
        reason: 'Follow-up overdue — call immediately',
        urgency: 'overdue' as const,
        leadId: typeof fu.leadId === 'object' ? fu.leadId?._id || '' : fu.leadId || '',
      })),
      ...pendingFu
        .filter((f) => new Date(f.scheduledAt).toDateString() === todayStr)
        .slice(0, 3)
        .map((fu) => ({
          id: `today-${fu._id}`,
          customerName:
            (typeof fu.customerId === 'object' && fu.customerId?.name) ||
            (typeof fu.leadId === 'object' && fu.leadId?.title) ||
            'Scheduled Callback',
          phone: (typeof fu.customerId === 'object' && fu.customerId?.primaryPhone) || '',
          reason: `Callback scheduled today at ${new Date(fu.scheduledAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
          urgency: 'today' as const,
          leadId: typeof fu.leadId === 'object' ? fu.leadId?._id || '' : fu.leadId || '',
        })),
      ...leads
        .filter((l) => l.status === 'NEW')
        .slice(0, 3)
        .map((l) => ({
          id: `lead-${l._id}`,
          customerName:
            (typeof l.customerId === 'object' && l.customerId?.name) || l.title,
          phone: (typeof l.customerId === 'object' && l.customerId?.primaryPhone) || '',
          reason: `${l.title} — First call pending`,
          urgency: 'new' as const,
          leadId: l._id,
        })),
    ].slice(0, 6);

    return (
      <div className="space-y-6">
        {error && <ErrorBanner message={error} onRetry={() => void loadDashboard()} />}

        <div className="neu-banner relative overflow-hidden rounded-3xl p-6 text-white sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#22D3EE]">
                Telecaller Calling Desk • Ext {user.extensionNumber || 'Unassigned'}
              </p>
              <h2 className="mt-1 font-display text-2xl font-extrabold text-white">
                Ready to Connect, {user.fullName}
              </h2>
              <p className="mt-1 text-sm text-[#CBD5E1]">
                Prioritize overdue callbacks, dial assigned leads, and log outcomes in your Calling Workspace.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link to="/calls">
                <Button size="pill">
                  <PhoneCall className="h-4 w-4" /> Open Calling Workspace
                </Button>
              </Link>
              <Link to="/follow-ups">
                <Button variant="secondary" size="pill">
                  <CalendarClock className="h-4 w-4" /> My Follow-ups
                </Button>
              </Link>
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <StatCard title="My Assigned Leads" value={<AnimatedCounter value={leads.length} />} icon={<GitBranch className="h-5 w-5" />} accent="blue" />
          <StatCard title="Calls Today" value={<AnimatedCounter value={todaysCalls} />} icon={<PhoneCall className="h-5 w-5" />} accent="cyan" />
          <StatCard title="Connected Calls" value={<AnimatedCounter value={connectedCalls} />} icon={<CheckCircle2 className="h-5 w-5" />} accent="emerald" />
          <StatCard title="Pending Follow-ups" value={<AnimatedCounter value={pendingFu.length} />} icon={<CalendarClock className="h-5 w-5" />} accent="amber" />
          <StatCard title="Overdue Follow-ups" value={<AnimatedCounter value={overdueFu.length} />} icon={<AlertTriangle className="h-5 w-5" />} accent="rose" />
          <StatCard title="Interested Leads" value={<AnimatedCounter value={interestedLeads} />} icon={<Sparkles className="h-5 w-5" />} accent="violet" />
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader
              title="My Next Actions"
              description="Prioritized calls and follow-ups for today"
              action={
                <Link to="/follow-ups" className="text-xs font-bold text-[#2563EB] hover:underline">
                  All follow-ups →
                </Link>
              }
            />
            {nextActions.length === 0 ? (
              <EmptyState
                icon={<CheckCircle2 className="h-6 w-6" />}
                title="All caught up!"
                description="No pending callbacks or new leads in your queue right now."
                action={<Link to="/calls"><Button size="sm">Open Dialpad</Button></Link>}
              />
            ) : (
              <div className="space-y-3">
                {nextActions.map((act) => (
                  <div key={act.id} className="neu-inset flex flex-wrap items-center justify-between gap-3 rounded-2xl p-3.5">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate font-bold text-[#0F172A]">{act.customerName}</p>
                        <Badge
                          variant={
                            act.urgency === 'overdue'
                              ? 'rose'
                              : act.urgency === 'today'
                              ? 'amber'
                              : 'sky'
                          }
                        >
                          {act.urgency === 'overdue' ? 'Overdue' : act.urgency === 'today' ? 'Due Today' : 'New Lead'}
                        </Badge>
                      </div>
                      <p className="mt-0.5 text-xs text-[#334155]">
                        {act.reason} {act.phone ? `• ${act.phone}` : ''}
                      </p>
                    </div>
                    <Link
                      to={`/calls?${new URLSearchParams({
                        ...(act.leadId ? { leadId: act.leadId } : {}),
                        ...(act.phone ? { phone: act.phone } : {}),
                      }).toString()}`}
                    >
                      <Button size="sm">
                        <PhoneCall className="h-3.5 w-3.5" /> Call Now
                      </Button>
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader
              title="Upcoming Callbacks"
              description="Scheduled follow-ups on your calendar"
              action={
                <Link to="/call-history" className="text-xs font-bold text-[#2563EB] hover:underline">
                  Call history →
                </Link>
              }
            />
            {pendingFu.length === 0 ? (
              <EmptyState icon={<CalendarClock className="h-6 w-6" />} title="No upcoming callbacks" description="Schedule follow-ups after completing a call." />
            ) : (
              <div className="space-y-3">
                {pendingFu.slice(0, 5).map((fu) => (
                  <div key={fu._id} className="neu-inset flex items-center justify-between gap-3 rounded-2xl p-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#0F172A]">
                        {typeof fu.customerId === 'object' && fu.customerId?.name ? fu.customerId.name : 'Customer Callback'}
                      </p>
                      <p className="text-xs text-[#334155]">{formatDateTime(fu.scheduledAt)}</p>
                    </div>
                    <Badge variant={getStatusVariant(fu.priority)}>{fu.priority}</Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    );
  }

  // ============================================================================
  // 6. EMPLOYEE DASHBOARD — General Employee Workspace (No Telecaller Clutter)
  // ============================================================================
  const pendingTasks = tasks.filter((t) => t.status === 'PENDING' || t.status === 'IN_PROGRESS');
  const completedTasks = tasks.filter((t) => t.status === 'COMPLETED');
  const employeeCanCall = canEmployeeMakeCalls(user);

  return (
    <div className="space-y-6">
      {error && <ErrorBanner message={error} onRetry={() => void loadDashboard()} />}

      <div className="neu-banner relative overflow-hidden rounded-3xl p-6 text-white sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#22D3EE]">
              Employee Workspace • {user?.branchName || 'Assigned Branch'}
            </p>
            <h2 className="mt-1 font-display text-2xl font-extrabold text-white">
              Welcome, {user?.fullName}
            </h2>
            <p className="mt-1 text-sm text-[#CBD5E1]">
              View your assigned tasks, team details, organizational announcements, and personal activity.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link to="/tasks">
              <Button size="pill">
                <CheckSquare className="h-4 w-4" /> My Tasks ({pendingTasks.length})
              </Button>
            </Link>
            <Link to="/profile">
              <Button variant="secondary" size="pill">
                <UserCircle className="h-4 w-4" /> My Profile
              </Button>
            </Link>
            {employeeCanCall && (
              <Link to="/calls">
                <Button variant="secondary" size="pill">
                  <PhoneCall className="h-4 w-4" /> Calling Workspace (Ext {user?.extensionNumber})
                </Button>
              </Link>
            )}
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Assigned Tasks" value={<AnimatedCounter value={tasks.length} />} icon={<CheckSquare className="h-5 w-5" />} accent="blue" />
        <StatCard title="Pending / In Progress" value={<AnimatedCounter value={pendingTasks.length} />} icon={<CalendarClock className="h-5 w-5" />} accent="amber" />
        <StatCard title="Completed Tasks" value={<AnimatedCounter value={completedTasks.length} />} icon={<CheckCircle2 className="h-5 w-5" />} accent="emerald" />
        <StatCard title="Notifications" value={<AnimatedCounter value={notifications.length} />} icon={<Bell className="h-5 w-5" />} accent="violet" />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader title="Profile & Team Information" description="Your current organizational assignment" />
          <div className="space-y-3 text-sm">
            <div className="neu-inset flex items-center justify-between rounded-2xl p-3">
              <span className="text-[#334155]">Role</span>
              <span className="font-bold text-[#0F172A]">{formatRoleDisplayName(user?.role)}</span>
            </div>
            <div className="neu-inset flex items-center justify-between rounded-2xl p-3">
              <span className="text-[#334155]">Designation</span>
              <span className="font-semibold text-[#0F172A]">{user?.designation || 'Staff Member'}</span>
            </div>
            <div className="neu-inset flex items-center justify-between rounded-2xl p-3">
              <span className="text-[#334155]">Branch</span>
              <span className="font-semibold text-[#0F172A]">{user?.branchName || 'Assigned Branch'}</span>
            </div>
            <div className="neu-inset flex items-center justify-between rounded-2xl p-3">
              <span className="text-[#334155]">Calling Access</span>
              <Badge variant={employeeCanCall ? 'emerald' : 'neutral'}>
                {employeeCanCall ? `Enabled (Ext ${user?.extensionNumber})` : 'Not Enabled'}
              </Badge>
            </div>
          </div>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader
            title="My Assigned Tasks"
            description="Tasks assigned to you by your manager or team leader"
            action={
              <Link to="/tasks" className="inline-flex items-center gap-1 text-xs font-bold text-[#2563EB] hover:underline">
                Open tasks <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          {tasks.length === 0 ? (
            <EmptyState icon={<CheckSquare className="h-6 w-6" />} title="No tasks assigned" description="Assigned operational tasks will appear here." />
          ) : (
            <div className="space-y-3">
              {tasks.slice(0, 5).map((t) => (
                <div key={t._id} className="neu-inset flex items-center justify-between gap-3 rounded-2xl p-3.5">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#0F172A]">{t.title}</p>
                    <p className="text-xs text-[#334155]">
                      Priority: {t.priority} {t.dueDate ? `• Due ${formatDateTime(t.dueDate)}` : ''}
                    </p>
                  </div>
                  <Badge variant={getStatusVariant(t.status)}>{t.status}</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="lg:col-span-12">
          <CardHeader
            title="Announcements & Recent Notifications"
            description="Organization updates and personal alerts"
            action={
              <Link to="/notifications" className="text-xs font-bold text-[#2563EB] hover:underline">
                View all →
              </Link>
            }
          />
          {notifications.length === 0 ? (
            <EmptyState
              icon={<Bell className="h-6 w-6" />}
              title="No new announcements"
              description="Organization announcements and task alerts appear here."
            />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {notifications.slice(0, 4).map((n) => (
                <div key={n._id} className="neu-inset rounded-2xl p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-bold text-[#0F172A]">{n.title}</p>
                    <Badge variant={n.isRead ? 'neutral' : 'sky'}>{n.isRead ? 'Read' : 'New'}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-[#334155]">{n.message}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
