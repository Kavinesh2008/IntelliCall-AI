import React, { useCallback, useEffect, useState } from 'react';
import { Eye, Search, ShieldCheck } from 'lucide-react';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { DataTable } from '../../components/common/DataTable';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { Modal } from '../../components/common/Modal';
import { Pagination } from '../../components/common/Pagination';
import { normalizeApiError } from '../../services/api/error';
import { auditService } from '../../services/audit/auditService';
import type { AuditLogRecord, PaginationMeta } from '../../types/api';
import { formatDateTime } from '../../utils/format';

export const AuditLogsPage: React.FC = () => {
  const [logs, setLogs] = useState<AuditLogRecord[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [page, setPage] = useState(1);
  const [actionFilter, setActionFilter] = useState('');
  const [entityFilter, setEntityFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedLog, setSelectedLog] = useState<AuditLogRecord | null>(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await auditService.list({
        page,
        limit: 15,
        ...(actionFilter ? { action: actionFilter.trim().toUpperCase() } : {}),
        ...(entityFilter ? { entityType: entityFilter.trim() } : {}),
      });
      setLogs(res.logs);
      setMeta(res.meta);
    } catch (err) {
      setError(normalizeApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [page, actionFilter, entityFilter]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  return (
    <div className="space-y-5">
      {error && <ErrorBanner message={error} onRetry={loadLogs} />}

      <Card>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            <div className="relative min-w-[200px] flex-1 max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#9BAAA2]" />
              <input
                value={actionFilter}
                onChange={(e) => {
                  setPage(1);
                  setActionFilter(e.target.value);
                }}
                placeholder="Filter by action (e.g. LEAD_ASSIGNED)..."
                className="h-10 w-full rounded-xl border border-white/10 bg-[#0B100E] pl-9 pr-3 text-sm text-[#F5F8F6] focus:border-[#00C878] focus:outline-none"
              />
            </div>
            <input
              value={entityFilter}
              onChange={(e) => {
                setPage(1);
                setEntityFilter(e.target.value);
              }}
              placeholder="Entity (Lead, Call, Report...)"
              className="h-10 w-48 rounded-xl border border-white/10 bg-[#0B100E] px-3 text-sm text-[#F5F8F6] focus:border-[#00C878] focus:outline-none"
            />
          </div>

          <Badge variant="emerald">READ-ONLY IMMUTABLE LOG</Badge>
        </div>

        <DataTable
          data={logs}
          loading={loading}
          rowKey={(l) => l._id}
          emptyState={
            <EmptyState
              icon={<ShieldCheck className="h-5 w-5" />}
              title="No audit events found"
              description="Important administrative, assignment, recording, and export actions appear here automatically."
            />
          }
          columns={[
            {
              key: 'action',
              header: 'Action',
              render: (l) => <Badge variant="sky">{l.action}</Badge>,
            },
            {
              key: 'actor',
              header: 'Actor',
              render: (l) => (
                <div className="text-xs">
                  <p className="font-semibold text-[#F5F8F6]">
                    {typeof l.actorId === 'object' && l.actorId ? l.actorId.fullName : 'System'}
                  </p>
                  <p className="text-[#9BAAA2]">{l.actorRole || '—'}</p>
                </div>
              ),
            },
            {
              key: 'entity',
              header: 'Affected Resource',
              render: (l) => (
                <div className="text-xs">
                  <p>{l.entityType}</p>
                  <p className="font-mono text-[11px] text-[#9BAAA2]">{l.entityId || '—'}</p>
                </div>
              ),
            },
            {
              key: 'timestamp',
              header: 'Timestamp',
              render: (l) => <span className="text-xs text-[#9BAAA2]">{formatDateTime(l.createdAt)}</span>,
            },
            {
              key: 'details',
              header: 'Metadata',
              className: 'text-right',
              render: (l) => (
                <Button size="sm" variant="ghost" onClick={() => setSelectedLog(l)} leftIcon={<Eye className="h-3.5 w-3.5" />}>
                  Inspect
                </Button>
              ),
            },
          ]}
        />
        <Pagination meta={meta} onPageChange={setPage} />
      </Card>

      <Modal
        open={Boolean(selectedLog)}
        onClose={() => setSelectedLog(null)}
        title={selectedLog ? `Audit Event • ${selectedLog.action}` : 'Audit Detail'}
      >
        {selectedLog && (
          <div className="space-y-3 text-xs">
            <div className="rounded-xl bg-[#0B100E] p-3.5">
              <p className="text-[#9BAAA2]">Actor & IP</p>
              <p className="mt-1 text-[#F5F8F6]">
                {typeof selectedLog.actorId === 'object' && selectedLog.actorId
                  ? `${selectedLog.actorId.fullName} (${selectedLog.actorId.email})`
                  : 'System'}{' '}
                • IP: {selectedLog.ipAddress || '—'}
              </p>
            </div>
            <div className="rounded-xl bg-[#0B100E] p-3.5">
              <p className="mb-1.5 text-[#9BAAA2]">Redacted Metadata</p>
              <pre className="overflow-x-auto font-mono text-[11px] text-[#20E58B]">
                {JSON.stringify(selectedLog.metadata || {}, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
