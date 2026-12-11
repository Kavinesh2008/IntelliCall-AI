import React, { useCallback, useEffect, useState } from 'react';
import { History, Volume2, VolumeX } from 'lucide-react';
import { AudioPlayer } from '../../components/common/AudioPlayer';
import { Badge, getStatusVariant } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { DataTable } from '../../components/common/DataTable';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { Modal } from '../../components/common/Modal';
import { Pagination } from '../../components/common/Pagination';
import { Select } from '../../components/common/Select';
import { CALL_OUTCOME, CALL_STATUS } from '../../constants/enums';
import { normalizeApiError } from '../../services/api/error';
import { callService } from '../../services/calls/callService';
import type { CallRecord, PaginationMeta } from '../../types/api';
import { formatDateTime, formatDuration } from '../../utils/format';

export const CallHistoryPage: React.FC = () => {
  const [calls, setCalls] = useState<CallRecord[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [outcomeFilter, setOutcomeFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [recordingModalCall, setRecordingModalCall] = useState<CallRecord | null>(null);
  const [recordingInfo, setRecordingInfo] = useState<{
    available: boolean;
    message?: string;
    details?: Record<string, unknown>;
    streamUrl?: string | null;
  } | null>(null);

  const loadCalls = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await callService.list({
        page,
        limit: 10,
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(outcomeFilter ? { outcome: outcomeFilter } : {}),
      });
      setCalls(res.calls);
      setMeta(res.meta);
    } catch (err) {
      setError(normalizeApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, outcomeFilter]);

  useEffect(() => {
    void loadCalls();
  }, [loadCalls]);

  const inspectRecording = async (call: CallRecord) => {
    setRecordingModalCall(call);
    setRecordingInfo(null);
    try {
      const res = await callService.getRecordingAccess(call._id);
      setRecordingInfo({ available: true, details: res, streamUrl: res.streamUrl || null });
    } catch (err) {
      setRecordingInfo({
        available: false,
        message: normalizeApiError(err).message || 'Recording unavailable',
      });
    }
  };

  return (
    <div className="space-y-5">
      {error && <ErrorBanner message={error} onRetry={loadCalls} />}

      <Card>
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <div className="w-44">
            <Select
              value={statusFilter}
              onChange={(e) => {
                setPage(1);
                setStatusFilter(e.target.value);
              }}
              placeholder="All Call Statuses"
              options={Object.values(CALL_STATUS).map((s) => ({ label: s, value: s }))}
            />
          </div>
          <div className="w-48">
            <Select
              value={outcomeFilter}
              onChange={(e) => {
                setPage(1);
                setOutcomeFilter(e.target.value);
              }}
              placeholder="All Outcomes"
              options={Object.values(CALL_OUTCOME).map((o) => ({ label: o, value: o }))}
            />
          </div>
        </div>

        <DataTable
          data={calls}
          loading={loading}
          rowKey={(c) => c._id}
          emptyState={
            <EmptyState
              icon={<History className="h-5 w-5" />}
              title="No calls logged yet"
              description="Calls initiated from the Calling Workspace appear here with duration, outcomes, and status."
            />
          }
          columns={[
            {
              key: 'customer',
              header: 'Customer & Code',
              render: (c) => (
                <div>
                  <p className="font-semibold text-[#F8FAFC]">
                    {typeof c.customerId === 'object' && c.customerId ? c.customerId.name : c.customerNumber}
                  </p>
                  <p className="font-mono text-xs text-[#A5B4C8]">{c.callCode}</p>
                </div>
              ),
            },
            {
              key: 'caller',
              header: 'Caller & Direction',
              render: (c) => (
                <div className="text-xs">
                  <p>{typeof c.callerId === 'object' && c.callerId ? c.callerId.fullName : 'Agent'}</p>
                  <p className="text-[#A5B4C8]">{c.direction} • {c.provider}</p>
                </div>
              ),
            },
            {
              key: 'status',
              header: 'Status',
              render: (c) => (
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant={getStatusVariant(c.status)}>{c.status}</Badge>
                  {c.isSimulated && <Badge variant="amber">MOCK</Badge>}
                </div>
              ),
            },
            {
              key: 'outcome',
              header: 'Outcome & Duration',
              render: (c) => (
                <div className="text-xs">
                  <p>{c.outcome || 'Pending'}</p>
                  <p className="font-mono text-[#A5B4C8]">{formatDuration(c.durationSeconds)}</p>
                </div>
              ),
            },
            {
              key: 'date',
              header: 'Timestamp',
              render: (c) => <span className="text-xs text-[#A5B4C8]">{formatDateTime(c.createdAt)}</span>,
            },
            {
              key: 'recording',
              header: 'Recording',
              className: 'text-right',
              render: (c) =>
                c.recordingStatus === 'AVAILABLE' ? (
                  <Button size="sm" variant="secondary" onClick={() => inspectRecording(c)} leftIcon={<Volume2 className="h-3.5 w-3.5 text-[#38BDF8]" />}>
                    Check Access
                  </Button>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs text-[#A5B4C8]">
                    <VolumeX className="h-3.5 w-3.5" /> Recording unavailable
                  </span>
                ),
            },
          ]}
        />
        <Pagination meta={meta} onPageChange={setPage} />
      </Card>

      <Modal
        open={Boolean(recordingModalCall)}
        onClose={() => setRecordingModalCall(null)}
        title={recordingModalCall ? `Recording Access • ${recordingModalCall.callCode}` : 'Recording'}
      >
        {!recordingInfo ? (
          <p className="text-xs text-[#A5B4C8]">Verifying authorized recording token...</p>
        ) : !recordingInfo.available ? (
          <div className="rounded-xl border border-slate-700/60/20 neu-inset p-4 text-xs text-[#A5B4C8]">
            Recording unavailable: {recordingInfo.message}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge variant={recordingModalCall?.isSimulated ? 'amber' : 'emerald'}>
                {recordingModalCall?.isSimulated ? 'SIMULATED METADATA ONLY' : 'AUTHORIZED RECORDING'}
              </Badge>
              <span className="text-xs text-[var(--ic-muted)]">
                Access expires {formatDateTime(String(recordingInfo.details?.expiresAt))}
              </span>
            </div>
            <AudioPlayer
              src={recordingModalCall?.isSimulated ? null : recordingInfo.streamUrl}
              title={`Recording • ${recordingModalCall?.callCode || ''}`}
              subtitle={recordingModalCall?.customerNumber || 'Customer Call'}
              durationSeconds={recordingModalCall?.durationSeconds || 0}
              unavailableMessage={
                recordingModalCall?.isSimulated
                  ? 'Simulated MOCK calls store metadata only; audio stream is unavailable.'
                  : 'External or unstored audio stream is unavailable unless local MixMonitor or storage upload is active.'
              }
            />
          </div>
        )}
      </Modal>
    </div>
  );
};
