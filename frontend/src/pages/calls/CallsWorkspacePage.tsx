import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Brain,
  CheckCircle2,
  Clock,
  Mic,
  MicOff,
  Phone,
  PhoneCall,
  PhoneOff,
  Radio,
  User,
} from 'lucide-react';
import { Badge, getStatusVariant } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { CallWaveform } from '../../components/common/CallWaveform';
import { Card, CardHeader } from '../../components/common/Card';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { Input } from '../../components/common/Input';
import { Modal } from '../../components/common/Modal';
import { Select } from '../../components/common/Select';
import {
  CALL_OUTCOME,
  CALL_STATUS,
  FOLLOWUP_PRIORITY,
  FOLLOWUP_TRIGGER_OUTCOMES,
  ROLES,
} from '../../constants/enums';
import { useAuth } from '../../contexts/AuthContext';
import { useSocket } from '../../contexts/SocketContext';
import { useToast } from '../../contexts/ToastContext';
import { normalizeApiError } from '../../services/api/error';
import { callService } from '../../services/calls/callService';
import { intelligenceService } from '../../services/intelligence/intelligenceService';
import { leadService } from '../../services/leads/leadService';
import { webrtcClient, type WebRtcStatus } from '../../services/telephony/webrtcClient';
import type { CallRecord, ExtensionRecord, Lead, MyExtensionCredentials } from '../../types/api';
import { formatDateTime, formatDuration, getId } from '../../utils/format';

export const CallsWorkspacePage: React.FC = () => {
  const { showToast } = useToast();
  const { subscribe } = useSocket();
  const [searchParams] = useSearchParams();
  const requestedLeadId = searchParams.get('leadId') || '';
  const PENDING_DISP_KEY = 'intellicall_pending_disposition_call_id';

  const [providerStatus, setProviderStatus] = useState<{
    activeProvider: string;
    isSimulated: boolean;
  }>({ activeProvider: 'MOCK', isSimulated: true });
  const [leads, setLeads] = useState<Lead[]>([]);
  const [selectedLeadId, setSelectedLeadId] = useState<string>(requestedLeadId);
  const [activeCall, setActiveCall] = useState<CallRecord | null>(null);
  const [callSeconds, setCallSeconds] = useState(0);
  const [recordingConsent, setRecordingConsent] = useState(false);
  const [preCallBrief, setPreCallBrief] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState(false);

  // Outcome & Follow-up form
  const [outcome, setOutcome] = useState<string>(CALL_OUTCOME.INTERESTED);
  const [callNotes, setCallNotes] = useState('');
  const [responseSummary, setResponseSummary] = useState('');
  const [nextFollowUpAt, setNextFollowUpAt] = useState('');
  const [followUpPriority, setFollowUpPriority] = useState<string>(FOLLOWUP_PRIORITY.HIGH);
  const [manualDialNumber, setManualDialNumber] = useState('');
  const [dispositionModalOpen, setDispositionModalOpen] = useState(false);

  // WebRTC & Internal Extension Dialer state
  const [myExt, setMyExt] = useState<MyExtensionCredentials | null>(null);
  const [peerExtensions, setPeerExtensions] = useState<ExtensionRecord[]>([]);
  const [targetExtension, setTargetExtension] = useState('');
  const [webrtcStatus, setWebrtcStatus] = useState<WebRtcStatus>('DISCONNECTED');
  const [muted, setMuted] = useState(false);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [statusRes, leadsRes, extCredRes, extListRes] = await Promise.all([
        callService.getProviderStatus(),
        leadService.list({ limit: 50 }),
        callService.getMyExtension().catch(() => null),
        callService.listExtensions({ status: 'ACTIVE', limit: 100 }).catch(() => ({ extensions: [] })),
      ]);
      setProviderStatus(statusRes);
      setLeads(leadsRes.leads);
      if (extCredRes) setMyExt(extCredRes);
      if (extListRes?.extensions) setPeerExtensions(extListRes.extensions);
      if (!selectedLeadId && leadsRes.leads.length > 0) {
        setSelectedLeadId(requestedLeadId || leadsRes.leads[0]._id);
      }
    } catch (err) {
      setError(normalizeApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [requestedLeadId, selectedLeadId]);

  useEffect(() => {
    void loadWorkspace();
    const pendingCallId = localStorage.getItem(PENDING_DISP_KEY);
    if (pendingCallId) {
      callService
        .getById(pendingCallId)
        .then((c) => {
          if (c && !c.outcome) {
            setActiveCall(c);
            setDispositionModalOpen(true);
          } else {
            localStorage.removeItem(PENDING_DISP_KEY);
          }
        })
        .catch(() => localStorage.removeItem(PENDING_DISP_KEY));
    }
  }, [loadWorkspace]);

  useEffect(() => {
    return subscribe('call:status', (payload) => {
      const status = String(payload.status || '');
      const isTerminal = ['COMPLETED', 'NO_ANSWER', 'BUSY', 'FAILED', 'CANCELLED'].includes(status);
      if (isTerminal && activeCall && payload.callId === activeCall._id) {
        setActiveCall((prev) => (prev ? { ...prev, status: status as CallRecord['status'] } : prev));
        if (!activeCall.outcome) {
          localStorage.setItem(PENDING_DISP_KEY, activeCall._id);
          setDispositionModalOpen(true);
        }
      }
    });
  }, [subscribe, activeCall]);

  const selectedLead = leads.find((l) => l._id === selectedLeadId) || null;
  const customerId = selectedLead ? getId(selectedLead.customerId) : '';

  useEffect(() => {
    if (!customerId) {
      setPreCallBrief(null);
      return;
    }
    let active = true;
    const loadBrief = async () => {
      try {
        const brief = await intelligenceService.getPreCallBrief(customerId);
        if (active) setPreCallBrief(brief);
      } catch {
        if (active) setPreCallBrief(null);
      }
    };
    void loadBrief();
    return () => {
      active = false;
    };
  }, [customerId]);

  useEffect(() => {
    const running =
      activeCall &&
      ['INITIATED', 'RINGING', 'ANSWERED'].includes(activeCall.status);
    if (!running) return;
    const timer = window.setInterval(() => {
      setCallSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeCall]);

  const handleStartCall = async () => {
    if (!selectedLead) return;
    setBusyAction(true);
    try {
      const call = await callService.initiateCall({
        leadId: selectedLead._id,
        recordingConsent,
        enableRecording: recordingConsent,
        ...(callNotes ? { notes: callNotes } : {}),
      });
      setActiveCall(call);
      setCallSeconds(0);
      showToast({
        title: call.isSimulated ? 'Simulated mock call initiated' : 'Outbound call initiated',
        description: `Call ${call.callCode} (${call.provider})`,
        variant: 'success',
      });
    } catch (err) {
      showToast({ title: 'Call initiation failed', description: normalizeApiError(err).message, variant: 'error' });
    } finally {
      setBusyAction(false);
    }
  };

  const handleStartManualCall = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualDialNumber.trim()) return;
    setBusyAction(true);
    try {
      const call = await callService.initiateCall({
        customerNumber: manualDialNumber.trim(),
        recordingConsent,
        enableRecording: recordingConsent,
        ...(callNotes ? { notes: callNotes } : {}),
      });
      setActiveCall(call);
      setCallSeconds(0);
      showToast({
        title: call.isSimulated ? 'Simulated manual call initiated' : 'Manual outbound call initiated',
        description: `Dialing ${manualDialNumber.trim()} (${call.callCode})`,
        variant: 'success',
      });
    } catch (err) {
      showToast({ title: 'Manual dial failed', description: normalizeApiError(err).message, variant: 'error' });
    } finally {
      setBusyAction(false);
    }
  };

  const handleSimulateTransition = async (nextStatus: string) => {
    if (!activeCall) return;
    setBusyAction(true);
    try {
      const isTerminal = ['COMPLETED', 'NO_ANSWER', 'BUSY', 'FAILED', 'CANCELLED'].includes(
        nextStatus
      );
      const updated = await callService.simulateStatus(activeCall._id, {
        status: nextStatus,
        ...(isTerminal ? { durationSeconds: Math.max(callSeconds, 12) } : {}),
      });
      setActiveCall(updated);
      if (isTerminal && !updated.outcome) {
        localStorage.setItem(PENDING_DISP_KEY, updated._id);
        setDispositionModalOpen(true);
      }
      showToast({ title: `Simulated call status: ${nextStatus}`, variant: 'info' });
    } catch (err) {
      showToast({ title: 'Status update failed', description: normalizeApiError(err).message, variant: 'error' });
    } finally {
      setBusyAction(false);
    }
  };

  const handleConnectWebRtc = async () => {
    if (!myExt?.assigned || !myExt.extension) {
      showToast({ title: 'No extension assigned', description: 'Ask Super Admin or Branch Admin to assign an extension first.', variant: 'warning' });
      return;
    }
    if (!myExt.webrtc.wssUrl || !myExt.webrtc.sipDomain) {
      setWebrtcStatus('UNCONFIGURED');
      showToast({
        title: 'Asterisk WSS URL not configured',
        description: 'Super Admin must configure Asterisk WSS URL & SIP Domain in Telephony & PBX settings. WebSocket signaling remains active.',
        variant: 'info',
      });
      return;
    }
    await webrtcClient.connect({
      extensionNumber: myExt.extension.extensionNumber,
      sipUsername: myExt.extension.sipUsername,
      sipSecret: myExt.extension.sipSecret,
      displayName: myExt.extension.displayName,
      wssUrl: myExt.webrtc.wssUrl,
      sipDomain: myExt.webrtc.sipDomain,
      stunServers: myExt.webrtc.stunServers,
      onStatusChange: (status) => setWebrtcStatus(status),
    });
  };

  const handleStartInternalCall = async () => {
    if (!targetExtension) return;
    setBusyAction(true);
    try {
      const call = await callService.initiateInternal({
        targetExtension,
        notes: 'Browser WebRTC extension call',
      });
      setActiveCall(call);
      setCallSeconds(0);
      if (webrtcStatus === 'REGISTERED') {
        await webrtcClient.callExtension(targetExtension);
      }
      showToast({
        title: `Calling Extension ${targetExtension}`,
        description: webrtcStatus === 'REGISTERED' ? 'Asterisk SIP.js WebRTC media active' : 'Real-time WebSocket signaling alert dispatched',
        variant: 'success',
      });
    } catch (err) {
      showToast({ title: 'Internal call failed', description: normalizeApiError(err).message, variant: 'error' });
    } finally {
      setBusyAction(false);
    }
  };

  const handleHangupCall = async () => {
    if (!activeCall) return;
    if (activeCall.callCategory === 'INTERNAL_WEBRTC') {
      setBusyAction(true);
      try {
        await webrtcClient.hangup();
        const updated = await callService.updateInternalStatus(activeCall._id, {
          status: CALL_STATUS.COMPLETED,
          durationSeconds: Math.max(callSeconds, 5),
        });
        setActiveCall(updated);
        if (!updated.outcome) {
          localStorage.setItem(PENDING_DISP_KEY, updated._id);
          setDispositionModalOpen(true);
        }
      } catch (err) {
        showToast({ title: 'Hangup sync failed', description: normalizeApiError(err).message, variant: 'error' });
      } finally {
        setBusyAction(false);
      }
      return;
    }
    await handleSimulateTransition(CALL_STATUS.COMPLETED);
  };

  const handleSubmitOutcome = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCall) return;
    const requiresFollowUp = (FOLLOWUP_TRIGGER_OUTCOMES as readonly string[]).includes(outcome);
    if (requiresFollowUp && !nextFollowUpAt) {
      showToast({
        title: 'Follow-up date required',
        description: `Please schedule Next Follow-up when selecting outcome ${outcome}.`,
        variant: 'warning',
      });
      return;
    }
    setBusyAction(true);
    try {
      await callService.submitOutcome(activeCall._id, {
        outcome,
        ...(callNotes ? { notes: callNotes } : {}),
        ...(responseSummary ? { customerResponseSummary: responseSummary } : {}),
        ...(nextFollowUpAt ? { nextFollowUpAt: new Date(nextFollowUpAt).toISOString() } : {}),
        followUpPriority,
      });
      showToast({
        title: 'Outcome saved',
        description: nextFollowUpAt || outcome === CALL_OUTCOME.CALLBACK_REQUESTED
          ? 'Follow-up task scheduled automatically.'
          : 'Lead record synchronized.',
        variant: 'success',
      });
      setCallNotes('');
      setResponseSummary('');
      setNextFollowUpAt('');
      setDispositionModalOpen(false);
      localStorage.removeItem(PENDING_DISP_KEY);
    } catch (err) {
      showToast({ title: 'Outcome error', description: normalizeApiError(err).message, variant: 'error' });
    } finally {
      setBusyAction(false);
    }
  };

  const { user } = useAuth();
  const memory = (preCallBrief?.memory as Record<string, unknown>) || null;

  if (user?.role === ROLES.EMPLOYEE && !user.canMakeCalls) {
    return (
      <Card>
        <EmptyState
          icon={<PhoneOff className="h-6 w-6 text-amber-400" />}
          title="Calling Workspace Restricted"
          description="Outbound calling is only available when an administrator enables calling permission (canMakeCalls) on your Employee profile."
        />
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      {error && <ErrorBanner message={error} onRetry={loadWorkspace} />}

      {/* Provider Mode Banner */}
      <div
        className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs ${
          providerStatus.isSimulated
            ? 'border-amber-500/35 bg-amber-500/10 text-amber-200'
            : 'border-[#00C878]/35 bg-[#00C878]/10 text-[#20E58B]'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <Radio className="h-4 w-4 shrink-0" />
          <span>
            {providerStatus.isSimulated
              ? 'TELEPHONY PROVIDER: MOCK (DEMO SIMULATION) — No real telephone network calls or audio streams are placed.'
              : `TELEPHONY PROVIDER: ${providerStatus.activeProvider} ACTIVE`}
          </span>
        </div>
        <Badge variant={providerStatus.isSimulated ? 'amber' : 'emerald'}>
          {providerStatus.isSimulated ? 'SIMULATED MODE' : 'LIVE PROVIDER'}
        </Badge>
      </div>

      {/* Browser-to-Browser WebRTC Extension Bar */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-bold text-[#F5F8F6]">Browser WebRTC Extension Dialer</p>
              <Badge variant={myExt?.assigned ? 'emerald' : 'neutral'}>
                {myExt?.assigned ? `My Ext: ${myExt.extension?.extensionNumber}` : 'No Extension Assigned'}
              </Badge>
              <Badge variant={webrtcStatus === 'REGISTERED' || webrtcStatus === 'IN_CALL' ? 'emerald' : 'amber'}>
                SIP.js: {webrtcStatus}
              </Badge>
            </div>
            <p className="text-xs text-[#9BAAA2]">
              {myExt?.webrtc?.centralOutboundNumber
                ? `Central Outbound Caller ID: ${myExt.webrtc.centralOutboundNumber}`
                : 'Uses central organization Asterisk PBX or WebSocket signaling fallback'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-52">
              <Select
                value={targetExtension}
                onChange={(e) => setTargetExtension(e.target.value)}
                placeholder="Call internal extension..."
                options={peerExtensions
                  .filter((ex) => ex.extensionNumber !== myExt?.extension?.extensionNumber)
                  .map((ex) => ({
                    label: `Ext ${ex.extensionNumber} — ${ex.displayName || ex.sipUsername}`,
                    value: ex.extensionNumber,
                  }))}
              />
            </div>
            <Button size="sm" variant="secondary" onClick={handleConnectWebRtc}>
              Connect WebRTC SIP
            </Button>
            <Button
              size="sm"
              disabled={!targetExtension}
              loading={busyAction}
              onClick={handleStartInternalCall}
              leftIcon={<PhoneCall className="h-3.5 w-3.5" />}
            >
              Call Extension
            </Button>
          </div>
        </div>
      </Card>

      {!loading && leads.length === 0 ? (
        <EmptyState
          icon={<PhoneCall className="h-5 w-5" />}
          title="No leads available to dial"
          description="Create or assign a lead first, then launch it in the calling workspace."
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* LEFT COLUMN: Lead & Customer Details */}
          <Card className="lg:col-span-4 space-y-4">
            <CardHeader
              title="Target Lead & Customer"
              description="Select a lead from your authorized queue"
            />
            <Select
              label="Active Lead Queue"
              value={selectedLeadId}
              onChange={(e) => setSelectedLeadId(e.target.value)}
              options={leads.map((l) => ({
                label: `${l.leadCode} • ${l.title}`,
                value: l._id,
              }))}
            />

            {selectedLead && (
              <div className="neu-elevated space-y-3 rounded-2xl p-4 text-sm">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <User className="h-4 w-4 text-[#38BDF8]" />
                    <span className="font-bold text-[#F4F7FC]">
                      {typeof selectedLead.customerId === 'object' && selectedLead.customerId
                        ? selectedLead.customerId.name
                        : 'Customer'}
                    </span>
                  </div>
                  <Badge variant={getStatusVariant(selectedLead.status)}>
                    {selectedLead.status}
                  </Badge>
                </div>
                <p className="font-mono text-base font-bold text-[#23C6B7]">
                  {typeof selectedLead.customerId === 'object' && selectedLead.customerId
                    ? selectedLead.customerId.primaryPhone
                    : '—'}
                </p>
                <p className="text-xs font-medium text-[#A9B7CA]">
                  Company:{' '}
                  <span className="font-semibold text-[#F4F7FC]">
                    {typeof selectedLead.customerId === 'object' && selectedLead.customerId?.company
                      ? selectedLead.customerId.company
                      : '—'}
                  </span>
                </p>
                <p className="text-xs font-medium text-[#A9B7CA]">
                  Lead Priority: <span className="font-semibold text-[#F4F7FC]">{selectedLead.priority}</span>
                </p>
              </div>
            )}

            <label className="neu-inset flex cursor-pointer items-start gap-2.5 rounded-2xl p-3.5 text-xs text-[#A9B7CA]">
              <input
                type="checkbox"
                checked={recordingConsent}
                onChange={(e) => setRecordingConsent(e.target.checked)}
                className="mt-0.5 accent-[#23C6B7]"
              />
              <span>
                Customer recording consent confirmed (recording metadata is only captured when org
                and branch allow recording).
              </span>
            </label>

            <form onSubmit={handleStartManualCall} className="space-y-3 border-t border-[#A9B7CA]/15 pt-3">
              <Input
                label="Manual Number Dialing"
                placeholder="+919876543210"
                value={manualDialNumber}
                onChange={(e) => setManualDialNumber(e.target.value)}
              />
              <div className="grid grid-cols-3 gap-2">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9', '+', '0', '#'].map((digit) => (
                  <button
                    key={digit}
                    type="button"
                    onClick={() => setManualDialNumber((prev) => `${prev}${digit}`)}
                    className="neu-elevated h-10 rounded-xl font-mono text-sm font-bold text-[#F4F7FC] transition hover:border-[#38BDF8]/50 hover:text-[#38BDF8] active:scale-95"
                  >
                    {digit}
                  </button>
                ))}
              </div>
              <Button
                type="submit"
                size="sm"
                variant="secondary"
                className="w-full"
                disabled={!manualDialNumber.trim()}
                loading={busyAction}
                leftIcon={<PhoneCall className="h-3.5 w-3.5" />}
              >
                Dial Number Manually
              </Button>
            </form>
          </Card>

          {/* CENTER COLUMN: Calling Controls & Outcome Form */}
          <Card className="lg:col-span-4 space-y-5">
            <CardHeader
              title="Dialer & Call Controls"
              description={activeCall ? `Call Code: ${activeCall.callCode}` : 'Ready to initiate call'}
              action={activeCall?.isSimulated ? <Badge variant="amber">DEMO / MOCK</Badge> : undefined}
            />

            <div className="neu-inset rounded-3xl p-6 text-center">
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#9275F5] to-[#23C6B7] text-white shadow-md">
                <Phone className="h-6 w-6" />
              </div>
              <p className="font-mono text-3xl font-extrabold text-[#F4F7FC]">
                {formatDuration(
                  activeCall && ['COMPLETED', 'FAILED', 'BUSY', 'NO_ANSWER'].includes(activeCall.status)
                    ? activeCall.durationSeconds
                    : callSeconds
                )}
              </p>
              <div className="mt-2 flex justify-center">
                <Badge variant={getStatusVariant(activeCall?.status || 'NEW')}>
                  {activeCall ? activeCall.status : 'IDLE'}
                </Badge>
              </div>
              <div className="mt-4">
                <CallWaveform
                  active={Boolean(
                    activeCall &&
                      !['COMPLETED', 'FAILED', 'BUSY', 'NO_ANSWER', 'CANCELLED'].includes(
                        activeCall.status
                      )
                  )}
                  color="cyan"
                  bars={16}
                />
              </div>

              <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                {(!activeCall ||
                  ['COMPLETED', 'FAILED', 'BUSY', 'NO_ANSWER', 'CANCELLED'].includes(
                    activeCall.status
                  )) && (
                  <Button
                    onClick={handleStartCall}
                    disabled={!selectedLead}
                    loading={busyAction}
                    leftIcon={<PhoneCall className="h-4 w-4" />}
                  >
                    {providerStatus.isSimulated ? 'Start Mock Call' : 'Start Call'}
                  </Button>
                )}

                {activeCall &&
                  ['INITIATED', 'RINGING', 'ANSWERED'].includes(activeCall.status) && (
                    <>
                      <Button
                        variant="secondary"
                        onClick={() => {
                          const next = !muted;
                          setMuted(next);
                          webrtcClient.setMuted(next);
                        }}
                        leftIcon={muted ? <MicOff className="h-4 w-4 text-rose-300" /> : <Mic className="h-4 w-4" />}
                      >
                        {muted ? 'Unmute' : 'Mute'}
                      </Button>
                      <Button
                        variant="danger"
                        onClick={handleHangupCall}
                        loading={busyAction}
                        leftIcon={<PhoneOff className="h-4 w-4" />}
                      >
                        End Call
                      </Button>
                    </>
                  )}
              </div>

              {activeCall?.isSimulated &&
                ['INITIATED', 'RINGING', 'ANSWERED'].includes(activeCall.status) && (
                  <div className="mt-4 border-t border-white/[0.08] pt-3">
                    <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                      Simulate Telephony Callback
                    </p>
                    <div className="flex flex-wrap justify-center gap-1.5">
                      {[CALL_STATUS.RINGING, CALL_STATUS.ANSWERED, CALL_STATUS.NO_ANSWER, CALL_STATUS.BUSY].map(
                        (st) => (
                          <Button
                            key={st}
                            size="sm"
                            variant="secondary"
                            onClick={() => handleSimulateTransition(st)}
                          >
                            {st}
                          </Button>
                        )
                      )}
                    </div>
                  </div>
                )}
            </div>

            {activeCall && (
              <form onSubmit={handleSubmitOutcome} className="space-y-3 border-t border-white/[0.08] pt-4">
                <p className="text-xs font-semibold text-[#F5F8F6]">Log Call Outcome & Follow-up</p>
                <Select
                  label="Outcome"
                  value={outcome}
                  onChange={(e) => setOutcome(e.target.value)}
                  options={Object.values(CALL_OUTCOME).map((o) => ({ label: o, value: o }))}
                />
                <Input
                  label="Customer Response Summary"
                  placeholder="Requested pricing sheet & Tuesday demo"
                  value={responseSummary}
                  onChange={(e) => setResponseSummary(e.target.value)}
                />
                <Input
                  label="Call Notes"
                  placeholder="Key discussion notes..."
                  value={callNotes}
                  onChange={(e) => setCallNotes(e.target.value)}
                />
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input
                    label="Next Follow-up"
                    type="datetime-local"
                    value={nextFollowUpAt}
                    onChange={(e) => setNextFollowUpAt(e.target.value)}
                  />
                  <Select
                    label="Follow-up Priority"
                    value={followUpPriority}
                    onChange={(e) => setFollowUpPriority(e.target.value)}
                    options={Object.values(FOLLOWUP_PRIORITY).map((p) => ({ label: p, value: p }))}
                  />
                </div>
                <Button type="submit" className="w-full" loading={busyAction} leftIcon={<CheckCircle2 className="h-4 w-4" />}>
                  Save Outcome
                </Button>
              </form>
            )}
          </Card>

          {/* RIGHT COLUMN: Smart Customer Memory */}
          <Card className="lg:col-span-4 space-y-4">
            <CardHeader
              title="Smart Customer Memory"
              description="Pre-call brief synthesized from verified interaction records"
              action={<Brain className="h-4 w-4 text-[#20E58B]" />}
            />

            {!memory ? (
              <div className="rounded-xl border border-dashed border-white/10 p-6 text-center text-xs text-[#9BAAA2]">
                Select a customer lead to view previous outcomes, commitments, and objections.
              </div>
            ) : (
              <div className="space-y-3 text-xs">
                <div className="rounded-xl bg-[#0B100E] p-3.5">
                  <p className="font-semibold text-[#20E58B]">Previous Outcomes</p>
                  {Array.isArray(memory.previousOutcomes) && memory.previousOutcomes.length > 0 ? (
                    <div className="mt-2 space-y-1.5">
                      {(memory.previousOutcomes as Array<Record<string, unknown>>).slice(0, 3).map((o, i) => (
                        <div key={i} className="flex items-center justify-between border-b border-white/[0.05] pb-1">
                          <span>{String(o.outcome)}</span>
                          <span className="text-[10px] text-[#9BAAA2]">{formatDateTime(String(o.occurredAt))}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-1 text-[#9BAAA2]">No prior outcomes recorded.</p>
                  )}
                </div>

                <div className="rounded-xl bg-[#0B100E] p-3.5">
                  <p className="font-semibold text-[#F5F8F6]">Captured Requirements & Preferences</p>
                  {Array.isArray(memory.requirements) && memory.requirements.length > 0 ? (
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[#9BAAA2]">
                      {(memory.requirements as Array<Record<string, unknown>>).map((r, i) => (
                        <li key={i}>{String(r.text)}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1 text-[#9BAAA2]">No captured requirements yet.</p>
                  )}
                </div>

                <div className="rounded-xl bg-[#0B100E] p-3.5">
                  <p className="flex items-center gap-1.5 font-semibold text-amber-300">
                    <AlertCircle className="h-3.5 w-3.5" /> Known Objections
                  </p>
                  {Array.isArray(memory.objections) && memory.objections.length > 0 ? (
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[#9BAAA2]">
                      {(memory.objections as Array<Record<string, unknown>>).map((o, i) => (
                        <li key={i}>{String(o.text)}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1 text-[#9BAAA2]">No objections logged.</p>
                  )}
                </div>

                <div className="rounded-xl bg-[#0B100E] p-3.5">
                  <p className="flex items-center gap-1.5 font-semibold text-[#F5F8F6]">
                    <Clock className="h-3.5 w-3.5 text-[#20E58B]" /> Pending Follow-ups
                  </p>
                  {Array.isArray(memory.pendingActions) && memory.pendingActions.length > 0 ? (
                    <div className="mt-1.5 space-y-1.5">
                      {(memory.pendingActions as Array<Record<string, unknown>>).map((p, i) => (
                        <p key={i} className="text-[#9BAAA2]">
                          {formatDateTime(String(p.scheduledAt))} — {String(p.notes || 'Follow-up')}
                        </p>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-1 text-[#9BAAA2]">No pending follow-ups.</p>
                  )}
                </div>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Automatic Post-Call Disposition Modal (persists across refresh) */}
      <Modal
        open={dispositionModalOpen && Boolean(activeCall)}
        onClose={() => setDispositionModalOpen(false)}
        title={`Call Disconnected — Log Disposition (${activeCall?.callCode || ''})`}
        description="Complete outcome, notes, and follow-up schedule to update CRM history."
      >
        <form onSubmit={handleSubmitOutcome} className="space-y-3">
          <Select
            label="Call Outcome"
            value={outcome}
            onChange={(e) => setOutcome(e.target.value)}
            options={Object.values(CALL_OUTCOME).map((o) => ({ label: o, value: o }))}
          />
          <Input
            label="Customer Response Summary"
            placeholder="Requested pricing sheet & Tuesday demo"
            value={responseSummary}
            onChange={(e) => setResponseSummary(e.target.value)}
          />
          <Input
            label="Call Notes"
            placeholder="Key discussion notes..."
            value={callNotes}
            onChange={(e) => setCallNotes(e.target.value)}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Next Follow-up"
              type="datetime-local"
              value={nextFollowUpAt}
              onChange={(e) => setNextFollowUpAt(e.target.value)}
            />
            <Select
              label="Follow-up Priority"
              value={followUpPriority}
              onChange={(e) => setFollowUpPriority(e.target.value)}
              options={Object.values(FOLLOWUP_PRIORITY).map((p) => ({ label: p, value: p }))}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setDispositionModalOpen(false)}>
              Later
            </Button>
            <Button type="submit" loading={busyAction} leftIcon={<CheckCircle2 className="h-4 w-4" />}>
              Save Disposition
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
