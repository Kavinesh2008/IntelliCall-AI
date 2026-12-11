import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  FileCode2,
  PhoneForwarded,
  PhoneIncoming,
  Plus,
  Radio,
  RefreshCw,
  Server,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { Badge, getStatusVariant } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card, CardHeader } from '../../components/common/Card';
import { DataTable } from '../../components/common/DataTable';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { Input } from '../../components/common/Input';
import { Modal } from '../../components/common/Modal';
import { Pagination } from '../../components/common/Pagination';
import { Select } from '../../components/common/Select';
import { TELEPHONY_PROVIDERS } from '../../constants/enums';
import { useToast } from '../../contexts/ToastContext';
import { normalizeApiError } from '../../services/api/error';
import { branchService } from '../../services/branches/branchService';
import { callService } from '../../services/calls/callService';
import { employeeService } from '../../services/employees/employeeService';
import type {
  AuthUser,
  Branch,
  ExtensionRecord,
  PaginationMeta,
  TelephonyConfigRecord,
} from '../../types/api';

export const TelephonyConfigPage: React.FC = () => {
  const { showToast } = useToast();

  const [config, setConfig] = useState<TelephonyConfigRecord | null>(null);
  const [extensions, setExtensions] = useState<ExtensionRecord[]>([]);
  const [extMeta, setExtMeta] = useState<PaginationMeta | undefined>();
  const [extPage, setExtPage] = useState(1);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [employees, setEmployees] = useState<AuthUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingConfig, setSavingConfig] = useState(false);
  const [testingAri, setTestingAri] = useState(false);
  const [savingNumbers, setSavingNumbers] = useState(false);

  // Asterisk form state
  const [activeProvider, setActiveProvider] = useState<string>(TELEPHONY_PROVIDERS.MOCK);
  const [asteriskForm, setAsteriskForm] = useState({
    host: '',
    ariBaseUrl: '',
    ariUsername: '',
    ariPassword: '',
    ariAppName: 'intellicall-stasis',
    amiPort: '5038',
    amiUsername: '',
    amiPassword: '',
    wssUrl: '',
    sipDomain: '',
    stunServers: 'stun:stun.l.google.com:19302',
    contextInternal: 'from-internal',
    contextInbound: 'from-pstn',
    contextOutbound: 'to-pstn',
    webhookSecret: '',
  });

  // Strictly 2 Central Virtual Numbers
  const [inboundNumber, setInboundNumber] = useState({
    number: '',
    label: 'Central Inbound Line',
    isActive: true,
    routingMode: 'QUEUE',
    defaultBranchId: '',
    callerIdName: 'IntelliCall Inbound',
  });
  const [outboundNumber, setOutboundNumber] = useState({
    number: '',
    label: 'Central Outbound Caller ID',
    isActive: true,
    routingMode: 'BRANCH_DEFAULT',
    defaultBranchId: '',
    callerIdName: 'IntelliCall AI',
  });

  // Extension modal
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [selectedEmpId, setSelectedEmpId] = useState('');
  const [customExtension, setCustomExtension] = useState('');
  const [replaceExisting, setReplaceExisting] = useState(false);
  const [assigningExt, setAssigningExt] = useState(false);

  // PJSIP snippet modal
  const [pjsipModalOpen, setPjsipModalOpen] = useState(false);
  const [pjsipText, setPjsipText] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cfgRes, extRes, brRes, empRes] = await Promise.all([
        callService.getCentralConfig(),
        callService.listExtensions({ page: extPage, limit: 10 }),
        branchService.list({ limit: 50 }),
        employeeService.list({ limit: 100 }),
      ]);
      setConfig(cfgRes);
      setActiveProvider(cfgRes.activeProvider);
      setAsteriskForm({
        host: cfgRes.asterisk?.host || '',
        ariBaseUrl: cfgRes.asterisk?.ariBaseUrl || '',
        ariUsername: cfgRes.asterisk?.ariUsername || '',
        ariPassword: '',
        ariAppName: cfgRes.asterisk?.ariAppName || 'intellicall-stasis',
        amiPort: String(cfgRes.asterisk?.amiPort || 5038),
        amiUsername: cfgRes.asterisk?.amiUsername || '',
        amiPassword: '',
        wssUrl: cfgRes.asterisk?.wssUrl || '',
        sipDomain: cfgRes.asterisk?.sipDomain || '',
        stunServers: (cfgRes.asterisk?.stunServers || ['stun:stun.l.google.com:19302']).join(', '),
        contextInternal: cfgRes.asterisk?.contextInternal || 'from-internal',
        contextInbound: cfgRes.asterisk?.contextInbound || 'from-pstn',
        contextOutbound: cfgRes.asterisk?.contextOutbound || 'to-pstn',
        webhookSecret: '',
      });
      setInboundNumber({
        number: cfgRes.centralInboundNumber?.number || '',
        label: cfgRes.centralInboundNumber?.label || 'Central Inbound Line',
        isActive: cfgRes.centralInboundNumber?.isActive ?? true,
        routingMode: cfgRes.centralInboundNumber?.routingMode || 'QUEUE',
        defaultBranchId: cfgRes.centralInboundNumber?.defaultBranchId || '',
        callerIdName: cfgRes.centralInboundNumber?.callerIdName || 'IntelliCall Inbound',
      });
      setOutboundNumber({
        number: cfgRes.centralOutboundNumber?.number || '',
        label: cfgRes.centralOutboundNumber?.label || 'Central Outbound Caller ID',
        isActive: cfgRes.centralOutboundNumber?.isActive ?? true,
        routingMode: cfgRes.centralOutboundNumber?.routingMode || 'BRANCH_DEFAULT',
        defaultBranchId: cfgRes.centralOutboundNumber?.defaultBranchId || '',
        callerIdName: cfgRes.centralOutboundNumber?.callerIdName || 'IntelliCall AI',
      });

      setExtensions(extRes.extensions);
      setExtMeta(extRes.meta);
      setBranches(brRes.branches);
      setEmployees(empRes.employees);
    } catch (err) {
      setError(normalizeApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [extPage]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      const payload: Record<string, unknown> = {
        activeProvider,
        asterisk: {
          host: asteriskForm.host,
          ariBaseUrl: asteriskForm.ariBaseUrl,
          ariUsername: asteriskForm.ariUsername,
          ...(asteriskForm.ariPassword ? { ariPassword: asteriskForm.ariPassword } : {}),
          ariAppName: asteriskForm.ariAppName,
          amiPort: Number(asteriskForm.amiPort) || 5038,
          amiUsername: asteriskForm.amiUsername,
          ...(asteriskForm.amiPassword ? { amiPassword: asteriskForm.amiPassword } : {}),
          wssUrl: asteriskForm.wssUrl,
          sipDomain: asteriskForm.sipDomain,
          stunServers: asteriskForm.stunServers
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          contextInternal: asteriskForm.contextInternal,
          contextInbound: asteriskForm.contextInbound,
          contextOutbound: asteriskForm.contextOutbound,
          ...(asteriskForm.webhookSecret ? { webhookSecret: asteriskForm.webhookSecret } : {}),
        },
      };
      const updated = await callService.updateCentralConfig(payload);
      setConfig(updated);
      showToast({ title: 'Central Asterisk PBX configuration saved', variant: 'success' });
    } catch (err) {
      showToast({ title: 'Failed to save configuration', description: normalizeApiError(err).message, variant: 'error' });
    } finally {
      setSavingConfig(false);
    }
  };

  const handleTestConnection = async () => {
    setTestingAri(true);
    try {
      const res = await callService.testAsteriskConnection({
        ...(asteriskForm.ariBaseUrl ? { ariBaseUrl: asteriskForm.ariBaseUrl } : {}),
        ...(asteriskForm.ariUsername ? { ariUsername: asteriskForm.ariUsername } : {}),
        ...(asteriskForm.ariPassword ? { ariPassword: asteriskForm.ariPassword } : {}),
      });
      if (res.connected) {
        showToast({ title: 'Asterisk ARI Connected', description: String(res.message), variant: 'success' });
      } else {
        showToast({ title: 'Asterisk Unreachable / Not Configured', description: String(res.message), variant: 'warning' });
      }
      await loadAll();
    } catch (err) {
      showToast({ title: 'Connection probe failed', description: normalizeApiError(err).message, variant: 'error' });
    } finally {
      setTestingAri(false);
    }
  };

  const handleSaveCentralNumbers = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingNumbers(true);
    try {
      await callService.updateCentralNumbers({
        centralInboundNumber: {
          ...inboundNumber,
          defaultBranchId: inboundNumber.defaultBranchId || null,
        },
        centralOutboundNumber: {
          ...outboundNumber,
          defaultBranchId: outboundNumber.defaultBranchId || null,
        },
      });
      showToast({
        title: 'Central virtual numbers updated',
        description: 'Organization inbound and outbound lines saved.',
        variant: 'success',
      });
      await loadAll();
    } catch (err) {
      showToast({ title: 'Failed to update central numbers', description: normalizeApiError(err).message, variant: 'error' });
    } finally {
      setSavingNumbers(false);
    }
  };

  const handleAssignExtension = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmpId) return;
    setAssigningExt(true);
    try {
      await callService.assignExtension({
        employeeId: selectedEmpId,
        ...(customExtension ? { extensionNumber: customExtension } : {}),
        webrtcEnabled: true,
        replaceExisting,
      });
      showToast({ title: 'Unique extension assigned', variant: 'success' });
      setAssignModalOpen(false);
      setSelectedEmpId('');
      setCustomExtension('');
      setReplaceExisting(false);
      await loadAll();
    } catch (err) {
      showToast({ title: 'Extension assignment failed', description: normalizeApiError(err).message, variant: 'error' });
    } finally {
      setAssigningExt(false);
    }
  };

  const handleDeactivateExtension = async (extensionId: string) => {
    try {
      await callService.deactivateExtension(extensionId, 'Deactivated from Central Telephony Console');
      showToast({ title: 'Extension deactivated', variant: 'info' });
      await loadAll();
    } catch (err) {
      showToast({ title: 'Deactivation failed', description: normalizeApiError(err).message, variant: 'error' });
    }
  };

  const openPjsipGenerator = async () => {
    try {
      const res = await callService.getPjsipConfig();
      setPjsipText(res.pjsipEndpointsConf || '; No active extensions found');
      setPjsipModalOpen(true);
    } catch (err) {
      showToast({ title: 'Unable to generate PJSIP snippet', description: normalizeApiError(err).message, variant: 'error' });
    }
  };

  return (
    <div className="space-y-6">
      {error && <ErrorBanner message={error} onRetry={loadAll} />}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#00C878]/20 bg-[#0D1914] px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#00C878]/15 text-[#38BDF8]">
            <Radio className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <p className="text-sm font-bold text-[#F8FAFC]">Central Organization Telephony Architecture</p>
              <Badge variant={config?.asterisk?.connectionStatus === 'CONNECTED' ? 'emerald' : 'amber'}>
                {config?.asterisk?.connectionStatus || 'NOT_CONFIGURED'}
              </Badge>
            </div>
            <p className="text-xs text-[#A5B4C8]">
              Super Admin exclusively manages the Asterisk PBX gateway and the organization&apos;s two central virtual lines (1 inbound + 1 outbound).
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={openPjsipGenerator} leftIcon={<FileCode2 className="h-3.5 w-3.5" />}>
            PJSIP Endpoints Conf
          </Button>
          <Button variant="secondary" size="sm" loading={testingAri} onClick={handleTestConnection} leftIcon={<RefreshCw className="h-3.5 w-3.5" />}>
            Test Asterisk ARI
          </Button>
        </div>
      </div>

      {/* Strictly TWO Central Virtual Numbers */}
      <Card>
        <CardHeader
          title="Central Organization Virtual Numbers (2-Line Policy)"
          description="Branches share these two centralized organization lines. Individual branches cannot provision separate trunks."
        />
        <form onSubmit={handleSaveCentralNumbers} className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-700/60/20 neu-inset p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#F8FAFC]">
                <PhoneIncoming className="h-4 w-4 text-[#38BDF8]" /> Central Inbound Number
              </div>
              <Badge variant={inboundNumber.isActive ? 'emerald' : 'neutral'}>
                {inboundNumber.isActive ? 'ACTIVE' : 'INACTIVE'}
              </Badge>
            </div>
            <Input
              label="Inbound DID / Virtual Number"
              placeholder="+918040009001"
              value={inboundNumber.number}
              onChange={(e) => setInboundNumber((s) => ({ ...s, number: e.target.value }))}
              required
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <Select
                label="Inbound Routing Mode"
                value={inboundNumber.routingMode}
                onChange={(e) => setInboundNumber((s) => ({ ...s, routingMode: e.target.value }))}
                options={[
                  { label: 'QUEUE', value: 'QUEUE' },
                  { label: 'ROUND_ROBIN', value: 'ROUND_ROBIN' },
                  { label: 'BRANCH_DEFAULT', value: 'BRANCH_DEFAULT' },
                  { label: 'EXTENSION', value: 'EXTENSION' },
                ]}
              />
              <Select
                label="Default Target Branch"
                value={inboundNumber.defaultBranchId}
                onChange={(e) => setInboundNumber((s) => ({ ...s, defaultBranchId: e.target.value }))}
                placeholder="Organization queue"
                options={branches.map((b) => ({ label: `${b.name} (${b.code})`, value: b._id }))}
              />
            </div>
          </div>

          <div className="rounded-xl border border-slate-700/60/20 neu-inset p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#F8FAFC]">
                <PhoneForwarded className="h-4 w-4 text-[#38BDF8]" /> Central Outbound Number
              </div>
              <Badge variant={outboundNumber.isActive ? 'emerald' : 'neutral'}>
                {outboundNumber.isActive ? 'ACTIVE' : 'INACTIVE'}
              </Badge>
            </div>
            <Input
              label="Outbound Caller ID Number"
              placeholder="+918040009002"
              value={outboundNumber.number}
              onChange={(e) => setOutboundNumber((s) => ({ ...s, number: e.target.value }))}
              required
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Outbound Display Label"
                value={outboundNumber.callerIdName}
                onChange={(e) => setOutboundNumber((s) => ({ ...s, callerIdName: e.target.value }))}
              />
              <Select
                label="Fallback Branch"
                value={outboundNumber.defaultBranchId}
                onChange={(e) => setOutboundNumber((s) => ({ ...s, defaultBranchId: e.target.value }))}
                placeholder="All branches"
                options={branches.map((b) => ({ label: `${b.name} (${b.code})`, value: b._id }))}
              />
            </div>
          </div>

          <div className="lg:col-span-2 flex justify-end">
            <Button type="submit" loading={savingNumbers} leftIcon={<CheckCircle2 className="h-4 w-4" />}>
              Save Two Central Numbers
            </Button>
          </div>
        </form>
      </Card>

      {/* Asterisk PBX & WebRTC Settings */}
      <Card>
        <CardHeader
          title="Asterisk PBX (PJSIP + ARI + WSS) Gateway Settings"
          description="Secrets (ARI/AMI passwords, SIP secrets) are stored encrypted/masked on the backend and never exposed to browsers."
        />
        <form onSubmit={handleSaveConfig} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <Select
              label="Active Telephony Provider"
              value={activeProvider}
              onChange={(e) => setActiveProvider(e.target.value)}
              options={[
                { label: 'MOCK (Development / Simulation)', value: TELEPHONY_PROVIDERS.MOCK },
                { label: 'ASTERISK (PJSIP + WebRTC PBX)', value: TELEPHONY_PROVIDERS.ASTERISK },
                { label: 'EXOTEL (Cloud Telephony)', value: TELEPHONY_PROVIDERS.EXOTEL },
                { label: 'PLIVO (Cloud Telephony)', value: TELEPHONY_PROVIDERS.PLIVO },
              ]}
            />
            <Input
              label="Asterisk WebRTC WSS URL"
              placeholder="wss://pbx.example.com:8089/ws"
              value={asteriskForm.wssUrl}
              onChange={(e) => setAsteriskForm((s) => ({ ...s, wssUrl: e.target.value }))}
            />
            <Input
              label="SIP Domain / Realm"
              placeholder="pbx.example.com"
              value={asteriskForm.sipDomain}
              onChange={(e) => setAsteriskForm((s) => ({ ...s, sipDomain: e.target.value }))}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              label="ARI Base URL"
              placeholder="http://127.0.0.1:8088"
              value={asteriskForm.ariBaseUrl}
              onChange={(e) => setAsteriskForm((s) => ({ ...s, ariBaseUrl: e.target.value }))}
            />
            <Input
              label="ARI Username"
              placeholder="intellicall_ari"
              value={asteriskForm.ariUsername}
              onChange={(e) => setAsteriskForm((s) => ({ ...s, ariUsername: e.target.value }))}
            />
            <Input
              label={`ARI Password ${config?.asterisk?.hasAriPassword ? '(configured — leave blank to keep)' : ''}`}
              type="password"
              placeholder="••••••••"
              value={asteriskForm.ariPassword}
              onChange={(e) => setAsteriskForm((s) => ({ ...s, ariPassword: e.target.value }))}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              label="STUN Servers (comma-separated)"
              value={asteriskForm.stunServers}
              onChange={(e) => setAsteriskForm((s) => ({ ...s, stunServers: e.target.value }))}
            />
            <Input
              label="Internal Dialplan Context"
              value={asteriskForm.contextInternal}
              onChange={(e) => setAsteriskForm((s) => ({ ...s, contextInternal: e.target.value }))}
            />
            <Input
              label="Outbound PSTN Context"
              value={asteriskForm.contextOutbound}
              onChange={(e) => setAsteriskForm((s) => ({ ...s, contextOutbound: e.target.value }))}
            />
          </div>

          {config?.asterisk?.lastTestMessage && (
            <div className="flex items-center gap-2 rounded-xl border border-slate-700/60/20 neu-inset px-3 py-2 text-xs text-[#A5B4C8]">
              <Server className="h-4 w-4 text-[#38BDF8]" />
              <span>
                Last test result ({config.asterisk.lastTestedAt ? new Date(config.asterisk.lastTestedAt).toLocaleString() : 'just now'}):{' '}
                <strong className="text-[#F8FAFC]">{config.asterisk.lastTestMessage}</strong>
              </span>
            </div>
          )}

          <div className="flex justify-end">
            <Button type="submit" loading={savingConfig}>
              Save Asterisk PBX Settings
            </Button>
          </div>
        </form>
      </Card>

      {/* Extension Registry */}
      <Card>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-[#F8FAFC]">Employee WebRTC Extensions Registry</h3>
            <p className="text-xs text-[#A5B4C8]">
              Unique 4-digit PJSIP extensions per employee (1001, 1002, ...). Duplicate active extensions are blocked automatically.
            </p>
          </div>
          <Button size="sm" onClick={() => setAssignModalOpen(true)} leftIcon={<Plus className="h-3.5 w-3.5" />}>
            Assign Extension
          </Button>
        </div>

        <DataTable
          loading={loading}
          data={extensions}
          rowKey={(r) => r._id}
          emptyState={<EmptyState icon={<ShieldAlert className="h-5 w-5" />} title="No extensions assigned yet" description="Assign unique WebRTC extensions to employees so they can place and receive browser calls." />}
          columns={[
            {
              key: 'ext',
              header: 'Extension',
              render: (r) => <span className="font-mono text-sm font-bold text-[#38BDF8]">{r.extensionNumber}</span>,
            },
            {
              key: 'user',
              header: 'Assigned Employee',
              render: (r) => {
                const u = typeof r.userId === 'object' && r.userId ? r.userId : null;
                return (
                  <div>
                    <p className="text-xs font-semibold text-[#F8FAFC]">{u?.fullName || r.displayName || 'Unassigned'}</p>
                    <p className="text-xs text-[#A5B4C8]">{u?.email || r.sipUsername}</p>
                  </div>
                );
              },
            },
            {
              key: 'branch',
              header: 'Branch',
              render: (r) => {
                const b = typeof r.branchId === 'object' && r.branchId ? r.branchId : null;
                return <span className="text-xs text-[#A5B4C8]">{b ? `${b.name} (${b.code})` : '-'}</span>;
              },
            },
            {
              key: 'sip',
              header: 'SIP Endpoint',
              render: (r) => <span className="font-mono text-xs text-[#F8FAFC]">{r.sipUsername}</span>,
            },
            {
              key: 'status',
              header: 'Status',
              render: (r) => <Badge variant={getStatusVariant(r.status)}>{r.status}</Badge>,
            },
            {
              key: 'actions',
              header: 'Actions',
              render: (r) =>
                r.status === 'ACTIVE' ? (
                  <Button size="sm" variant="danger" onClick={() => handleDeactivateExtension(r._id)} leftIcon={<Trash2 className="h-3 w-3" />}>
                    Deactivate
                  </Button>
                ) : (
                  <span className="text-xs text-[#A5B4C8]">Recyclable</span>
                ),
            },
          ]}
        />
        <Pagination meta={extMeta} onPageChange={setExtPage} />
      </Card>

      <Modal open={assignModalOpen} onClose={() => setAssignModalOpen(false)} title="Assign Employee Telephony Extension">
        <form onSubmit={handleAssignExtension} className="space-y-4">
          <Select
            label="Employee"
            value={selectedEmpId}
            onChange={(e) => setSelectedEmpId(e.target.value)}
            placeholder="Select active employee"
            options={employees.map((emp) => ({
              label: `${emp.fullName} (${emp.role})${emp.extensionNumber ? ` — Ext ${emp.extensionNumber}` : ''}`,
              value: emp._id || emp.id,
            }))}
            required
          />
          <Input
            label="Extension Number (optional — auto-generates next like 1001 if blank)"
            placeholder="1001"
            value={customExtension}
            onChange={(e) => setCustomExtension(e.target.value)}
          />
          <label className="flex items-center gap-2 text-xs text-[#A5B4C8]">
            <input
              type="checkbox"
              checked={replaceExisting}
              onChange={(e) => setReplaceExisting(e.target.checked)}
              className="rounded border-white/20 neu-inset text-[#38BDF8]"
            />
            Replace employee&apos;s current active extension if already assigned
          </label>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setAssignModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={assigningExt}>Assign Extension</Button>
          </div>
        </form>
      </Modal>

      <Modal open={pjsipModalOpen} onClose={() => setPjsipModalOpen(false)} title="Generated Asterisk PJSIP Endpoints Config" maxWidthClass="max-w-3xl">
        <div className="space-y-3">
          <p className="text-xs text-[#A5B4C8]">
            Paste into <code className="text-[#38BDF8]">/etc/asterisk/pjsip_endpoints.conf</code> and replace{' '}
            <code className="text-amber-800">&lt;STORED_IN_DB_SIP_SECRET&gt;</code> or use ARA realtime database backing.
          </p>
          <pre className="max-h-96 overflow-auto rounded-xl border border-slate-700/60/25 bg-[#1F2A37] p-4 font-mono text-xs text-slate-100">
            {pjsipText}
          </pre>
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<Copy className="h-3.5 w-3.5" />}
              onClick={() => {
                void navigator.clipboard.writeText(pjsipText);
                showToast({ title: 'Copied PJSIP snippet to clipboard', variant: 'success' });
              }}
            >
              Copy Snippet
            </Button>
            <Button onClick={() => setPjsipModalOpen(false)}>Close</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
