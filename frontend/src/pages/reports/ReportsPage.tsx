import React, { useCallback, useEffect, useState } from 'react';
import { CalendarClock, Download, PhoneCall, TrendingUp, Users } from 'lucide-react';
import { Button } from '../../components/common/Button';
import { Card, CardHeader } from '../../components/common/Card';
import { DataTable } from '../../components/common/DataTable';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { PageSkeleton } from '../../components/common/LoadingSkeleton';
import { StatCard } from '../../components/common/StatCard';
import { ROLES } from '../../constants/enums';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { analyticsService, type AnalyticsDashboardResponse } from '../../services/analytics/analyticsService';
import { normalizeApiError } from '../../services/api/error';
import { reportService } from '../../services/reports/reportService';
import { downloadBinaryBlob, downloadCsvBlob, formatDuration } from '../../utils/format';

export const ReportsPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isPersonalRole = user?.role === ROLES.TELECALLER || user?.role === ROLES.EMPLOYEE;
  const [includeSimulated, setIncludeSimulated] = useState(false);
  const [overview, setOverview] = useState<Record<string, unknown> | null>(null);
  const [personalMetrics, setPersonalMetrics] = useState<AnalyticsDashboardResponse | null>(null);
  const [branches, setBranches] = useState<Array<Record<string, unknown>>>([]);
  const [employees, setEmployees] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = { includeSimulated: String(includeSimulated) };
      if (isPersonalRole) {
        const my = await analyticsService.getMyDashboard({ period: 'MONTHLY', ...params });
        setPersonalMetrics(my);
        return;
      }
      const [ov, br, emp] = await Promise.all([
        reportService.getOverview(params),
        reportService.getBranchReport(params),
        reportService.getEmployeeReport(params),
      ]);
      setOverview(ov);
      setBranches(br.branches);
      setEmployees(emp.employees);
    } catch (err) {
      setError(normalizeApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [includeSimulated, isPersonalRole]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  if (loading) return <PageSkeleton />;

  if (isPersonalRole) {
    const m = personalMetrics?.metrics;
    return (
      <div className="space-y-6">
        {error && <ErrorBanner message={error} onRetry={loadReports} />}
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-lg font-bold text-[#F4F7FC]">Personal Performance Report</h3>
              <p className="text-sm text-[#A9B7CA]">30-day activity computed from MongoDB records</p>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-[#A9B7CA]">
              <input
                type="checkbox"
                checked={includeSimulated}
                onChange={(e) => setIncludeSimulated(e.target.checked)}
                className="accent-[#38BDF8]"
              />
              Include simulated MOCK calls
            </label>
          </div>
        </Card>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            accent="cyan"
            title="Calls Completed"
            value={`${m?.completedCalls ?? 0} / ${m?.totalCalls ?? 0}`}
            subtitle={`Avg talk time ${formatDuration(m?.avgCallDurationSeconds ?? 0)}`}
            icon={<PhoneCall className="h-5 w-5" />}
          />
          <StatCard
            accent="blue"
            title="Assigned Leads"
            value={m?.totalAssignedLeads ?? 0}
            subtitle={`${m?.convertedLeads ?? 0} converted`}
            icon={<Users className="h-5 w-5" />}
          />
          <StatCard
            accent="emerald"
            title="Conversion Rate"
            value={`${m?.conversionRatePercent ?? 0}%`}
            subtitle="Converted / assigned leads"
            icon={<TrendingUp className="h-5 w-5" />}
          />
          <StatCard
            accent="violet"
            title="Follow-up Completion"
            value={`${m?.completedFollowUps ?? 0} / ${m?.totalFollowUps ?? 0}`}
            subtitle={`${m?.overdueFollowUps ?? 0} overdue`}
            icon={<CalendarClock className="h-5 w-5" />}
          />
        </div>
      </div>
    );
  }

  const handleExport = async (reportType: 'employees' | 'branches', format: 'csv' | 'xlsx' | 'pdf' = 'csv') => {
    try {
      const dateStr = new Date().toISOString().slice(0, 10);
      if (format === 'xlsx') {
        const blob = await reportService.exportExcel({
          reportType,
          includeSimulated: String(includeSimulated),
        });
        downloadBinaryBlob(blob, `intellicall-${reportType}-${dateStr}.xlsx`);
        showToast({ title: `Exported ${reportType} Excel (.xlsx)`, variant: 'success' });
      } else if (format === 'pdf') {
        const blob = await reportService.exportPdf({
          reportType,
          includeSimulated: String(includeSimulated),
        });
        downloadBinaryBlob(blob, `intellicall-${reportType}-${dateStr}.pdf`);
        showToast({ title: `Exported ${reportType} PDF (.pdf)`, variant: 'success' });
      } else {
        const csv = await reportService.exportCsv({
          reportType,
          includeSimulated: String(includeSimulated),
        });
        downloadCsvBlob(csv, `intellicall-${reportType}-${dateStr}.csv`);
        showToast({ title: `Exported ${reportType} CSV`, variant: 'success' });
      }
    } catch (err) {
      showToast({ title: 'Export failed', description: normalizeApiError(err).message, variant: 'error' });
    }
  };

  if (loading) return <PageSkeleton />;

  return (
    <div className="space-y-6">
      {error && <ErrorBanner message={error} onRetry={loadReports} />}

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <span className="text-xs font-semibold text-[#F5F8F6]">
              Total Customers Scoped: <strong className="text-[#20E58B]">{String(overview?.totalCustomers ?? 0)}</strong>
            </span>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#9BAAA2]">
              <input
                type="checkbox"
                checked={includeSimulated}
                onChange={(e) => setIncludeSimulated(e.target.checked)}
                className="accent-[#00C878]"
              />
              Include simulated MOCK calls
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => handleExport('branches', 'csv')}
              leftIcon={<Download className="h-3.5 w-3.5 text-[#20E58B]" />}
            >
              Branches CSV
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => handleExport('employees', 'csv')}
              leftIcon={<Download className="h-3.5 w-3.5 text-[#20E58B]" />}
            >
              Employees CSV
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => handleExport('employees', 'xlsx')}
              leftIcon={<Download className="h-3.5 w-3.5 text-[#20E58B]" />}
            >
              Excel (.xlsx)
            </Button>
            <Button
              size="sm"
              onClick={() => handleExport('employees', 'pdf')}
              leftIcon={<Download className="h-3.5 w-3.5" />}
            >
              PDF Report
            </Button>
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader title="Branch Comparison Report" description="Lead conversion and call throughput across authorized branches" />
        <DataTable
          data={branches}
          rowKey={(b) => String(b.branchId)}
          emptyState={<p className="py-6 text-center text-xs text-[#9BAAA2]">No branch report data available.</p>}
          columns={[
            { key: 'name', header: 'Branch', render: (b) => <span className="font-semibold">{String(b.branchName)}</span> },
            { key: 'leads', header: 'Leads', render: (b) => String(b.totalLeads ?? 0) },
            { key: 'conv', header: 'Converted', render: (b) => `${String(b.convertedLeads ?? 0)} (${String(b.conversionRatePercent ?? 0)}%)` },
            { key: 'calls', header: 'Completed Calls', render: (b) => `${String(b.completedCalls ?? 0)} / ${String(b.totalCalls ?? 0)}` },
            { key: 'dur', header: 'Avg Call Duration', render: (b) => formatDuration(Number(b.avgCallDurationSeconds || 0)) },
          ]}
        />
      </Card>

      <Card>
        <CardHeader title="Employee Performance Report" description="Aggregated live MongoDB counts per employee" />
        <DataTable
          data={employees}
          rowKey={(e, ) => String(e.employeeId || e.fullName)}
          emptyState={<p className="py-6 text-center text-xs text-[#9BAAA2]">No employee performance data available.</p>}
          columns={[
            { key: 'name', header: 'Employee', render: (e) => <span className="font-semibold">{String(e.fullName)}</span> },
            { key: 'role', header: 'Role', render: (e) => <span className="text-xs text-[#9BAAA2]">{String(e.role)}</span> },
            { key: 'leads', header: 'Leads', render: (e) => String(e.totalLeads ?? 0) },
            { key: 'converted', header: 'Converted', render: (e) => String(e.convertedLeads ?? 0) },
            { key: 'calls', header: 'Calls Completed', render: (e) => `${String(e.completedCalls ?? 0)} / ${String(e.totalCalls ?? 0)}` },
          ]}
        />
      </Card>
    </div>
  );
};
