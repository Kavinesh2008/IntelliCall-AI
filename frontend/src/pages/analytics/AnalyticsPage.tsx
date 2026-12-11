import React, { useCallback, useEffect, useState } from 'react';
import { BarChart3, CalendarClock, PhoneCall, Sparkles, TrendingUp } from 'lucide-react';
import {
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
import { Card, CardHeader } from '../../components/common/Card';
import { DataTable } from '../../components/common/DataTable';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { PageSkeleton } from '../../components/common/LoadingSkeleton';
import { Select } from '../../components/common/Select';
import { StatCard } from '../../components/common/StatCard';
import { ROLES } from '../../constants/enums';
import { useAuth } from '../../contexts/AuthContext';
import { analyticsService, type AnalyticsDashboardResponse } from '../../services/analytics/analyticsService';
import { normalizeApiError } from '../../services/api/error';
import { intelligenceService } from '../../services/intelligence/intelligenceService';
import { formatDuration } from '../../utils/format';

export const AnalyticsPage: React.FC<{ personalOnly?: boolean }> = ({ personalOnly = false }) => {
  const { user } = useAuth();
  const canMgmt =
    !personalOnly &&
    [ROLES.SUPER_ADMIN, ROLES.BRANCH_MANAGER, ROLES.TEAM_LEADER].includes(
      user?.role as typeof ROLES.SUPER_ADMIN
    );

  const [period, setPeriod] = useState('MONTHLY');
  const [includeSimulated, setIncludeSimulated] = useState(false);
  const [dashboard, setDashboard] = useState<AnalyticsDashboardResponse | null>(null);
  const [prioritizedLeads, setPrioritizedLeads] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = { period, includeSimulated: String(includeSimulated) };
      const dash = canMgmt
        ? await analyticsService.getManagementOverview(params)
        : await analyticsService.getMyDashboard(params);
      setDashboard(dash);

      if (user?.role !== ROLES.EMPLOYEE) {
        const intel = await intelligenceService.listPrioritizedLeads();
        setPrioritizedLeads((intel.leads as Array<Record<string, unknown>>) || []);
      }
    } catch (err) {
      setError(normalizeApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [period, includeSimulated, canMgmt, user?.role]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  if (loading) return <PageSkeleton />;

  const m = dashboard?.metrics;
  const barData = [
    { name: 'Assigned', value: m?.totalAssignedLeads || 0 },
    { name: 'Contacted', value: m?.leadsContacted || 0 },
    { name: 'Interested', value: m?.interestedLeads || 0 },
    { name: 'Converted', value: m?.convertedLeads || 0 },
  ];

  const pieData = [
    { name: 'Completed', value: m?.completedCalls || 0, color: '#20E58B' },
    { name: 'Failed / Missed', value: m?.failedCalls || 0, color: '#FB7185' },
  ];

  return (
    <div className="space-y-6">
      {error && <ErrorBanner message={error} onRetry={loadAnalytics} />}

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <div className="w-44">
              <Select
                label="Period Window"
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
                options={[
                  { label: 'Daily (24h)', value: 'DAILY' },
                  { label: 'Weekly (7d)', value: 'WEEKLY' },
                  { label: 'Monthly (30d)', value: 'MONTHLY' },
                ]}
              />
            </div>

            <label className="mt-5 inline-flex cursor-pointer items-center gap-2 text-xs text-[#334155]">
              <input
                type="checkbox"
                checked={includeSimulated}
                onChange={(e) => setIncludeSimulated(e.target.checked)}
                className="accent-[#3B6FF5]"
              />
              Include simulated MOCK test calls
            </label>
          </div>

          <Badge variant="emerald">Scope: {dashboard?.scope || 'EMPLOYEE'}</Badge>
        </div>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          highlight
          title="Conversion Rate"
          value={`${m?.conversionRatePercent ?? 0}%`}
          subtitle={`${m?.convertedLeads ?? 0} converted of ${m?.totalAssignedLeads ?? 0}`}
          icon={<TrendingUp className="h-5 w-5" />}
        />
        <StatCard
          title="Total Calls"
          value={m?.totalCalls ?? 0}
          subtitle={`${m?.completedCalls ?? 0} completed • ${m?.answeredCalls ?? 0} answered`}
          icon={<PhoneCall className="h-5 w-5" />}
        />
        <StatCard
          title="Avg Call Duration"
          value={formatDuration(m?.avgCallDurationSeconds)}
          subtitle={`Total talk time ${formatDuration(m?.totalTalkTimeSeconds)}`}
          icon={<BarChart3 className="h-5 w-5" />}
        />
        <StatCard
          title="Follow-up Completion"
          value={`${m?.followUpCompletionRatePercent ?? 0}%`}
          subtitle={`${m?.overdueFollowUps ?? 0} overdue`}
          icon={<CalendarClock className="h-5 w-5" />}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader title="Lead Funnel Breakdown" description="Exact operational counts from MongoDB" />
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barData}>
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
                <Bar dataKey="value" fill="#00C878" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader title="Call Completion Ratio" description="Completed vs Missed/Failed calls" />
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={4}>
                  {pieData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#101714',
                    borderColor: 'rgba(255,255,255,0.1)',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {user?.role !== ROLES.EMPLOYEE && (
        <Card>
          <CardHeader
            title="Predictive Lead Priority (Explainable Heuristic)"
            description="Transparent rule-based prioritization (non-ML) ranked by interest, engagement, and follow-up urgency"
            action={<Sparkles className="h-4 w-4 text-[#2563EB]" />}
          />
          <DataTable
            data={prioritizedLeads.slice(0, 15)}
            rowKey={(r) => String(r.leadId)}
            emptyState={<p className="py-6 text-center text-xs text-[#334155]">No active leads to score.</p>}
            columns={[
              {
                key: 'lead',
                header: 'Lead',
                render: (r) => (
                  <div>
                    <p className="font-semibold text-[#0F172A]">{String(r.title)}</p>
                    <p className="font-mono text-xs text-[#334155]">{String(r.leadCode)}</p>
                  </div>
                ),
              },
              {
                key: 'score',
                header: 'Priority Score',
                render: (r) => {
                  const intel = r.intelligence as Record<string, unknown>;
                  return (
                    <span className="font-mono text-sm font-bold text-[#2563EB]">
                      {String(intel?.priorityScore ?? 0)} / 100
                    </span>
                  );
                },
              },
              {
                key: 'category',
                header: 'Category',
                render: (r) => {
                  const intel = r.intelligence as Record<string, unknown>;
                  const cat = String(intel?.priorityCategory || 'MEDIUM');
                  return <Badge variant={getStatusVariant(cat)}>{cat}</Badge>;
                },
              },
              {
                key: 'next',
                header: 'Recommended Action',
                render: (r) => {
                  const intel = r.intelligence as Record<string, unknown>;
                  return <span className="text-xs text-[#334155]">{String(intel?.recommendedNextAction || '—')}</span>;
                },
              },
            ]}
          />
        </Card>
      )}
    </div>
  );
};
