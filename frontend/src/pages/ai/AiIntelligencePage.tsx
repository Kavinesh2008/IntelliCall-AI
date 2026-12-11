import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Brain,
  CheckCircle2,
  FileText,
  Sparkles,
  Target,
} from 'lucide-react';
import { Badge, getStatusVariant } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card, CardHeader } from '../../components/common/Card';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { Pagination } from '../../components/common/Pagination';
import { Select } from '../../components/common/Select';
import { SENTIMENT_VALUES } from '../../constants/enums';
import { useToast } from '../../contexts/ToastContext';
import { normalizeApiError } from '../../services/api/error';
import { callService } from '../../services/calls/callService';
import { intelligenceService } from '../../services/intelligence/intelligenceService';
import { mockState } from '../../services/mock/mockDataStore';
import type { CallAnalysisRecord, CallRecord, PaginationMeta } from '../../types/api';
import { formatDateTime } from '../../utils/format';

export const AiIntelligencePage: React.FC = () => {
  const { showToast } = useToast();
  const [analyses, setAnalyses] = useState<CallAnalysisRecord[]>([]);
  const [completedCalls, setCompletedCalls] = useState<CallRecord[]>([]);
  const [selectedCallId, setSelectedCallId] = useState('');
  const [sentimentFilter, setSentimentFilter] = useState('');
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeItem, setActiveItem] = useState<CallAnalysisRecord | null>(null);
  const [showDemoPreview, setShowDemoPreview] = useState(false);
  const [aiDisabledReason, setAiDisabledReason] = useState<string | null>(null);
  const [queuing, setQueuing] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [convRes, callRes] = await Promise.all([
        intelligenceService.listCallAnalyses({
          page,
          limit: 10,
          ...(sentimentFilter ? { sentiment: sentimentFilter } : {}),
        }),
        callService.list({ status: 'COMPLETED', limit: 25 }),
      ]);
      setAnalyses(convRes.analyses);
      setMeta(convRes.meta);
      setCompletedCalls(callRes.calls);
      if (convRes.analyses.length > 0) {
        setActiveItem(convRes.analyses[0]);
        setShowDemoPreview(false);
      }
    } catch (err) {
      setError(normalizeApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [page, sentimentFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleAnalyzeCall = async () => {
    if (!selectedCallId) return;
    setQueuing(true);
    setAiDisabledReason(null);
    try {
      await intelligenceService.queueCallAnalysis(selectedCallId);
      showToast({ title: 'Call analysis queued', variant: 'success' });
      await loadData();
    } catch (err) {
      const normalized = normalizeApiError(err);
      if (normalized.statusCode === 503) {
        setAiDisabledReason(normalized.message);
      }
      showToast({ title: 'AI Analysis unavailable', description: normalized.message, variant: 'warning' });
    } finally {
      setQueuing(false);
    }
  };

  const displayedItem = showDemoPreview ? mockState.analyses[0] : activeItem;

  return (
    <div className="space-y-5">
      {error && <ErrorBanner message={error} onRetry={loadData} />}

      {/* Clear configuration notice */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
        <div className="flex items-center gap-2.5">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-300" />
          <span>
            {aiDisabledReason
              ? aiDisabledReason
              : 'External AI speech-to-text / LLM credentials (AI_PROVIDER & AI_API_KEY) remain optional on the backend. Calling works normally without AI enabled.'}
          </span>
        </div>
        <Button
          size="sm"
          variant={showDemoPreview ? 'primary' : 'secondary'}
          onClick={() => setShowDemoPreview((v) => !v)}
        >
          {showDemoPreview ? 'Hide Sample Preview' : 'Preview Sample Layout (DEMO)'}
        </Button>
      </div>

      {/* Queue Analysis Toolbar */}
      <Card>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-1 flex-wrap items-end gap-3">
            <div className="min-w-[240px] flex-1 max-w-md">
              <Select
                label="Analyze Completed Call"
                value={selectedCallId}
                onChange={(e) => setSelectedCallId(e.target.value)}
                placeholder="Select a completed call..."
                options={completedCalls.map((c) => ({
                  label: `${c.callCode} • ${c.customerNumber}`,
                  value: c._id,
                }))}
              />
            </div>
            <Button
              onClick={handleAnalyzeCall}
              disabled={!selectedCallId}
              loading={queuing}
              leftIcon={<Sparkles className="h-4 w-4" />}
            >
              Run Analysis
            </Button>
          </div>
          <div className="w-44">
            <Select
              label="Sentiment Filter"
              value={sentimentFilter}
              onChange={(e) => {
                setPage(1);
                setSentimentFilter(e.target.value);
              }}
              placeholder="All Sentiments"
              options={Object.values(SENTIMENT_VALUES).map((s) => ({ label: s, value: s }))}
            />
          </div>
        </div>
      </Card>

      {displayedItem ? (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Left list */}
          {analyses.length > 0 && !showDemoPreview && (
            <Card className="lg:col-span-4 space-y-3">
              <CardHeader title="Processed Calls" description={`${analyses.length} record(s)`} />
              <div className="space-y-2">
                {analyses.map((a) => (
                  <button
                    key={a._id}
                    type="button"
                    onClick={() => setActiveItem(a)}
                    className={`w-full rounded-xl border p-3 text-left text-xs transition ${
                      displayedItem._id === a._id
                        ? 'border-[#00C878]/40 bg-[#00C878]/10'
                        : 'border-white/[0.08] bg-[#0B100E] hover:border-white/15'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#F5F8F6]">
                        {typeof a.callId === 'object' && a.callId ? a.callId.callCode : 'Call'}
                      </span>
                      <Badge variant={getStatusVariant(a.sentiment || a.status)}>
                        {a.sentiment || a.status}
                      </Badge>
                    </div>
                    <p className="mt-1 line-clamp-2 text-[11px] text-[#9BAAA2]">
                      {a.summary || 'Pending summary'}
                    </p>
                  </button>
                ))}
              </div>
              <Pagination meta={meta} onPageChange={setPage} />
            </Card>
          )}

          {/* Right detail */}
          <div className={`${analyses.length > 0 && !showDemoPreview ? 'lg:col-span-8' : 'lg:col-span-12'} space-y-5`}>
            <Card>
              <CardHeader
                title="Conversation Intelligence Report"
                description={
                  showDemoPreview
                    ? 'SAMPLE DEMO ILLUSTRATION — Not generated from a live customer call'
                    : `Analyzed ${formatDateTime(displayedItem.createdAt)}`
                }
                action={
                  <div className="flex items-center gap-2">
                    {(showDemoPreview || displayedItem.isSimulated) && (
                      <Badge variant="amber">DEMO SAMPLE</Badge>
                    )}
                    <Badge variant={getStatusVariant(displayedItem.sentiment || displayedItem.status)}>
                      {displayedItem.sentiment || displayedItem.status}
                    </Badge>
                  </div>
                }
              />

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-xl bg-[#0B100E] p-4">
                  <p className="text-[11px] text-[#9BAAA2]">Customer Intent</p>
                  <p className="mt-1 text-xs font-semibold text-[#F5F8F6]">
                    {displayedItem.customerIntent || '—'}
                  </p>
                </div>
                <div className="rounded-xl bg-[#0B100E] p-4">
                  <p className="text-[11px] text-[#9BAAA2]">Suggested Outcome</p>
                  <p className="mt-1 text-xs font-semibold text-[#20E58B]">
                    {displayedItem.suggestedOutcome || '—'}
                  </p>
                </div>
                <div className="rounded-xl bg-[#0B100E] p-4">
                  <p className="text-[11px] text-[#9BAAA2]">Quality Score</p>
                  <p className="mt-1 font-display text-lg font-bold text-[#F5F8F6]">
                    {displayedItem.qualityScore !== null && displayedItem.qualityScore !== undefined
                      ? `${displayedItem.qualityScore}/100`
                      : '—'}
                  </p>
                </div>
              </div>

              <div className="mt-4 rounded-xl border border-white/[0.08] bg-[#0B100E] p-4">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-[#20E58B]">
                  <Brain className="h-4 w-4" /> Executive Summary
                </p>
                <p className="mt-2 text-xs leading-relaxed text-[#F5F8F6]">
                  {displayedItem.summary || 'No summary generated.'}
                </p>
              </div>

              <div className="mt-4 grid gap-4 md:grid-cols-3 text-xs">
                <div className="rounded-xl bg-[#0B100E] p-4">
                  <p className="flex items-center gap-1.5 font-semibold text-[#F5F8F6]">
                    <Target className="h-3.5 w-3.5 text-[#20E58B]" /> Requirements
                  </p>
                  <ul className="mt-2 list-disc space-y-1 pl-4 text-[#9BAAA2]">
                    {(displayedItem.requirements || []).map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl bg-[#0B100E] p-4">
                  <p className="flex items-center gap-1.5 font-semibold text-amber-300">
                    <AlertTriangle className="h-3.5 w-3.5" /> Objections
                  </p>
                  <ul className="mt-2 list-disc space-y-1 pl-4 text-[#9BAAA2]">
                    {(displayedItem.objections || []).map((o, i) => (
                      <li key={i}>{o}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl bg-[#0B100E] p-4">
                  <p className="flex items-center gap-1.5 font-semibold text-[#20E58B]">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Action Items
                  </p>
                  <ul className="mt-2 list-disc space-y-1 pl-4 text-[#9BAAA2]">
                    {(displayedItem.promisedActions || []).map((p, i) => (
                      <li key={i}>{p}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="mt-4 rounded-xl border border-white/[0.08] bg-[#0B100E] p-4">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-[#F5F8F6]">
                  <FileText className="h-4 w-4 text-[#9BAAA2]" /> Transcript
                </p>
                <p className="mt-2 whitespace-pre-wrap font-mono text-xs leading-relaxed text-[#9BAAA2]">
                  {displayedItem.transcript || 'Transcript not available.'}
                </p>
              </div>
            </Card>
          </div>
        </div>
      ) : (
        !loading && (
          <EmptyState
            icon={<Brain className="h-5 w-5" />}
            title="No conversation intelligence records yet"
            description="Complete a recorded call with an AI provider configured, or click Preview Sample Layout (DEMO) above to inspect the output layout."
          />
        )
      )}
    </div>
  );
};
