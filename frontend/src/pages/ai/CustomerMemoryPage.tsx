import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Database, Edit3 } from 'lucide-react';
import { Badge, getStatusVariant } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card, CardHeader } from '../../components/common/Card';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { Input } from '../../components/common/Input';
import { Modal } from '../../components/common/Modal';
import { Select } from '../../components/common/Select';
import { useToast } from '../../contexts/ToastContext';
import { normalizeApiError } from '../../services/api/error';
import { customerService } from '../../services/customers/customerService';
import { intelligenceService } from '../../services/intelligence/intelligenceService';
import type { Customer } from '../../types/api';
import { formatDateTime } from '../../utils/format';

export const CustomerMemoryPage: React.FC = () => {
  const { showToast } = useToast();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [brief, setBrief] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [correctOpen, setCorrectOpen] = useState(false);
  const [field, setField] = useState<'preferences' | 'requirements' | 'objections'>('requirements');
  const [correctedValue, setCorrectedValue] = useState('');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await customerService.list({ limit: 100 });
      setCustomers(res.customers);
      if (res.customers.length > 0 && !selectedCustomerId) {
        setSelectedCustomerId(res.customers[0]._id);
      }
    } catch (err) {
      setError(normalizeApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [selectedCustomerId]);

  useEffect(() => {
    void loadCustomers();
  }, [loadCustomers]);

  const loadBrief = useCallback(async () => {
    if (!selectedCustomerId) {
      setBrief(null);
      return;
    }
    try {
      const data = await intelligenceService.getPreCallBrief(selectedCustomerId);
      setBrief(data);
    } catch (err) {
      setError(normalizeApiError(err).message);
    }
  }, [selectedCustomerId]);

  useEffect(() => {
    void loadBrief();
  }, [loadBrief]);

  const handleCorrect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomerId) return;
    setSaving(true);
    try {
      await intelligenceService.correctCustomerMemory(selectedCustomerId, {
        field,
        correctedValue,
        ...(reason ? { reason } : {}),
      });
      showToast({ title: 'Customer memory corrected', variant: 'success' });
      setCorrectOpen(false);
      setCorrectedValue('');
      setReason('');
      await loadBrief();
    } catch (err) {
      showToast({ title: 'Correction failed', description: normalizeApiError(err).message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const cust = (brief?.customer as Record<string, unknown>) || null;
  const mem = (brief?.memory as Record<string, unknown>) || null;

  return (
    <div className="space-y-5">
      {error && <ErrorBanner message={error} onRetry={loadBrief} />}

      <Card>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-[260px] flex-1 max-w-md">
            <Select
              label="Select Customer"
              value={selectedCustomerId}
              onChange={(e) => setSelectedCustomerId(e.target.value)}
              placeholder="Choose customer..."
              options={customers.map((c) => ({
                label: `${c.name} (${c.customerCode} • ${c.primaryPhone})`,
                value: c._id,
              }))}
            />
          </div>

          {selectedCustomerId && (
            <Button
              variant="secondary"
              onClick={() => setCorrectOpen(true)}
              leftIcon={<Edit3 className="h-4 w-4 text-[#20E58B]" />}
            >
              Add Verified Correction
            </Button>
          )}
        </div>
      </Card>

      {!loading && customers.length === 0 ? (
        <EmptyState
          icon={<Database className="h-5 w-5" />}
          title="No customer records found"
          description="Create a customer first to synthesize traceable Smart Customer Memory briefs."
        />
      ) : cust && mem ? (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader
              title={String(cust.name)}
              description={`${String(cust.customerCode)} • ${String(cust.primaryPhone)}`}
              action={<Badge variant={getStatusVariant(String(cust.status))}>{String(cust.status)}</Badge>}
            />
            <div className="space-y-4 text-xs">
              <div>
                <p className="font-semibold text-[#20E58B]">Captured Preferences</p>
                {Array.isArray(mem.preferences) && mem.preferences.length > 0 ? (
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[#9BAAA2]">
                    {(mem.preferences as Array<Record<string, unknown>>).map((p, i) => (
                      <li key={i}>
                        {String(p.text)} <span className="text-[10px]">({String(p.sourceType)})</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-[#9BAAA2]">No captured preferences.</p>
                )}
              </div>

              <div>
                <p className="font-semibold text-[#F5F8F6]">Requirements</p>
                {Array.isArray(mem.requirements) && mem.requirements.length > 0 ? (
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[#9BAAA2]">
                    {(mem.requirements as Array<Record<string, unknown>>).map((r, i) => (
                      <li key={i}>{String(r.text)}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-[#9BAAA2]">No requirements recorded yet.</p>
                )}
              </div>

              <div>
                <p className="flex items-center gap-1.5 font-semibold text-amber-300">
                  <AlertCircle className="h-3.5 w-3.5" /> Objections
                </p>
                {Array.isArray(mem.objections) && mem.objections.length > 0 ? (
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[#9BAAA2]">
                    {(mem.objections as Array<Record<string, unknown>>).map((o, i) => (
                      <li key={i}>{String(o.text)}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-[#9BAAA2]">No objections recorded.</p>
                )}
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title="Previous Outcomes & Pending Commitments" description="Synthesized strictly from backend records" />
            <div className="space-y-4 text-xs">
              <div>
                <p className="font-semibold text-[#F5F8F6]">Recent Call Summaries</p>
                {Array.isArray(mem.recentSummaries) && mem.recentSummaries.length > 0 ? (
                  <div className="mt-2 space-y-2">
                    {(mem.recentSummaries as Array<Record<string, unknown>>).map((s, i) => (
                      <div key={i} className="rounded-xl bg-[#0B100E] p-3">
                        <p className="text-[#F5F8F6]">{String(s.summary)}</p>
                        <p className="mt-1 text-[10px] text-[#9BAAA2]">{formatDateTime(String(s.occurredAt))}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-1 text-[#9BAAA2]">No analyzed call summaries yet.</p>
                )}
              </div>

              <div>
                <p className="flex items-center gap-1.5 font-semibold text-[#20E58B]">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Call Outcomes
                </p>
                {Array.isArray(mem.previousOutcomes) && mem.previousOutcomes.length > 0 ? (
                  <div className="mt-2 space-y-1.5">
                    {(mem.previousOutcomes as Array<Record<string, unknown>>).map((o, i) => (
                      <div key={i} className="flex items-center justify-between rounded-xl bg-[#0B100E] p-3">
                        <span>{String(o.outcome)}</span>
                        <span className="text-[10px] text-[#9BAAA2]">{formatDateTime(String(o.occurredAt))}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-1 text-[#9BAAA2]">No prior outcomes.</p>
                )}
              </div>
            </div>
          </Card>
        </div>
      ) : null}

      <Modal open={correctOpen} onClose={() => setCorrectOpen(false)} title="Record Memory Correction">
        <form onSubmit={handleCorrect} className="space-y-4">
          <Select
            label="Memory Category"
            value={field}
            onChange={(e) => setField(e.target.value as typeof field)}
            options={[
              { label: 'Requirements', value: 'requirements' },
              { label: 'Preferences', value: 'preferences' },
              { label: 'Objections', value: 'objections' },
            ]}
          />
          <Input
            label="Verified Fact"
            required
            placeholder="Prefers WhatsApp summary prior to afternoon calls"
            value={correctedValue}
            onChange={(e) => setCorrectedValue(e.target.value)}
          />
          <Input
            label="Reason / Source Context (Optional)"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCorrectOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save Correction
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
