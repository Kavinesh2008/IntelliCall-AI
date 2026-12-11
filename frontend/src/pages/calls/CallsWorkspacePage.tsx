import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Mic,
  MicOff,
  PauseCircle,
  Phone,
  PhoneCall,
  PhoneOff,
  PlayCircle,
  Radio,
  User,
} from 'lucide-react';
import type { Invitation } from 'sip.js';
import { Badge, getStatusVariant } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { CallWaveform } from '../../components/common/CallWaveform';
import { Card, CardHeader } from '../../components/common/Card';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { Input } from '../../components/common/Input';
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
import { leadService } from '../../services/leads/leadService';
import { webrtcClient, type WebRtcStatus } from '../../services/telephony/webrtcClient';
import type { CallRecord, Lead, MyExtensionCredentials } from '../../types/api';
import { formatDateTime, formatDuration } from '../../utils/format';

const OUTCOME_OPTIONS = [
  { label: 'Connected — Interested', value: CALL_OUTCOME.INTERESTED },
  { label: 'Connected — Not Interested', value: CALL_OUTCOME.NOT_INTERESTED },
  { label: 'No Answer', value: CALL_OUTCOME.NO_ANSWER },
  { label: 'Busy', value: CALL_OUTCOME.BUSY },
  { label: 'Call Back Requested', value: CALL_OUTCOME.CALL_BACK_REQUESTED },
  { label: 'Wrong Number', value: CALL_OUTCOME.WRONG_NUMBER },
  { label: 'Follow-up Required', value: CALL_OUTCOME.FOLLOW_UP_REQUIRED },
];

function getFriendlyCallState(status?: string): string {
  switch (status) {
    case CALL_STATUS.INITIATED:
      return 'Connecting...';
    case CALL_STATUS.RINGING:
      return 'Ringing...';
    case CALL_STATUS.ANSWERED:
    case CALL_STATUS.CONNECTED:
      return 'Connected';
    case CALL_STATUS.ON_HOLD:
      return 'On Hold';
    case CALL_STATUS.COMPLETED:
      return 'Call Ended';
    case CALL_STATUS.BUSY:
      return 'Busy';
    case CALL_STATUS.NO_ANSWER:
      return 'No Answer';
    case CALL_STATUS.FAILED:
      return 'Failed';
    case CALL_STATUS.CANCELLED:
      return 'Cancelled';
    default:
      return 'Ready to Call';
  }
}

function normalizeDialedE164(raw: string, cc: string): string | null {
  const cleaned = raw.replace(/[\s()-]/g, '');
  if (!cleaned) return null;
  if (cleaned.startsWith('+')) {
    return /^\+[1-9]\d{6,14}$/.test(cleaned) ? cleaned : null;
  }
  if (!/^\d{6,15}$/.test(cleaned)) return null;
  if (cc) {
    const combined = `${cc}${cleaned.replace(/^0+/, '')}`;
    return /^\+[1-9]\d{6,14}$/.test(combined) ? combined : null;
  }
  return null;
}

export const CallsWorkspacePage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { subscribe } = useSocket();
  const [searchParams] = useSearchParams();
  const requestedLeadId = searchParams.get('leadId') || '';

  const [providerStatus, setProviderStatus] = useState<{
    activeProvider: string;
    isSimulated: boolean;
  }>({ activeProvider: 'MOCK', isSimulated: true });
  const [leads, setLeads] = useState<Lead[]>([]);
  const [selectedLeadId, setSelectedLeadId] = useState<string>(requestedLeadId);
  const [recentCustomerCalls, setRecentCustomerCalls] = useState<CallRecord[]>([]);
  const [activeCall, setActiveCall] = useState<CallRecord | null>(null);
  const [callSeconds, setCallSeconds] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState(false);

  // Dialer state
  const [countryCode, setCountryCode] = useState('+91');
  const [phoneInput, setPhoneInput] = useState('');

  // WebRTC state
  const [myExt, setMyExt] = useState<MyExtensionCredentials | null>(null);
  const [webrtcStatus, setWebrtcStatus] = useState<WebRtcStatus>('DISCONNECTED');
  const [webrtcDetail, setWebrtcDetail] = useState('');
  const [incomingSipInvite, setIncomingSipInvite] = useState<{
    from: string;
    invitation: Invitation;
  } | null>(null);
  const [muted, setMuted] = useState(false);

  // Section C: Call Result & Next Action
  const [outcome, setOutcome] = useState<string>(CALL_OUTCOME.INTERESTED);
  const [customerResponse, setCustomerResponse] = useState('');
  const [callNotes, setCallNotes] = useState('');
  const [followUpRequired, setFollowUpRequired] = useState(false);
  const [followUpDate, setFollowUpDate] = useState('');
  const [followUpTime, setFollowUpTime] = useState('11:00');
  const [resultSavedMsg, setResultSavedMsg] = useState<string | null>(null);

  const selectedLead = useMemo(
    () => leads.find((l) => l._id === selectedLeadId) || null,
    [leads, selectedLeadId]
  );

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [statusRes, leadsRes, extCredRes, callsRes] = await Promise.all([
        callService.getProviderStatus(),
        leadService.list({ limit: 50 }),
        callService.getMyExtension().catch(() => null),
        callService.list({ limit: 20 }).catch(() => ({ calls: [] as CallRecord[] })),
      ]);
      setProviderStatus(statusRes);
      setLeads(leadsRes.leads || []);
      setRecentCustomerCalls(callsRes.calls || []);
      if (extCredRes) setMyExt(extCredRes);

      const initialLead =
        (requestedLeadId && leadsRes.leads.find((l) => l._id === requestedLeadId)) ||
        leadsRes.leads[0] ||
        null;

      if (initialLead && !selectedLeadId) {
        setSelectedLeadId(initialLead._id);
        const custPhone =
          typeof initialLead.customerId === 'object' && initialLead.customerId
            ? initialLead.customerId.primaryPhone
            : '';
        if (custPhone && !phoneInput) {
          setPhoneInput(custPhone);
        }
      }
    } catch (err) {
      setError(normalizeApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [requestedLeadId, selectedLeadId, phoneInput]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  // Sync phone input when telecaller switches lead
  const handleSelectLead = (leadId: string) => {
    setSelectedLeadId(leadId);
    const lead = leads.find((l) => l._id === leadId);
    const custPhone =
      lead && typeof lead.customerId === 'object' && lead.customerId
        ? lead.customerId.primaryPhone
        : '';
    if (custPhone) setPhoneInput(custPhone);
  };

  // Real-time Socket.IO call state updates
  useEffect(() => {
    return subscribe('call:status', (payload) => {
      const status = String(payload.status || '');
      if (activeCall && payload.callId === activeCall._id) {
        setActiveCall((prev) =>
          prev
            ? {
                ...prev,
                status: status as CallRecord['status'],
                ...(payload.durationSeconds !== undefined
                  ? { durationSeconds: Number(payload.durationSeconds) }
                  : {}),
              }
            : prev
        );
      }
    });
  }, [subscribe, activeCall]);

  // Live call duration timer
  useEffect(() => {
    const running =
      activeCall &&
      ['INITIATED', 'RINGING', 'ANSWERED', 'CONNECTED'].includes(activeCall.status);
    if (!running) return;
    const timer = window.setInterval(() => {
      setCallSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeCall]);

  const normalizedE164 = normalizeDialedE164(phoneInput, countryCode);
  const phoneError =
    phoneInput.trim().length > 0 && !normalizedE164
      ? 'Please enter a valid 7–15 digit phone number.'
      : null;

  const isCallInProgress = Boolean(
    activeCall &&
      ['INITIATED', 'RINGING', 'ANSWERED', 'CONNECTED', 'ON_HOLD'].includes(activeCall.status)
  );
  const isCallEnded = Boolean(
    activeCall &&
      ['COMPLETED', 'NO_ANSWER', 'BUSY', 'FAILED', 'CANCELLED'].includes(activeCall.status)
  );

  const handleConnectWebRtc = async () => {
    if (!myExt?.assigned || !myExt.extension) {
      showToast({
        title: 'No extension assigned',
        description: 'Ask your administrator to assign a SIP extension.',
        variant: 'warning',
      });
      return;
    }
    if (!myExt.webrtc.wssUrl || !myExt.webrtc.sipDomain) {
      setWebrtcStatus('UNCONFIGURED');
      setWebrtcDetail('Asterisk WSS URL & SIP Domain not configured');
      showToast({
        title: 'Phone server not configured',
        description: 'Asterisk WSS URL and SIP Domain must be set by your administrator.',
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
      onStatusChange: (status, detail) => {
        setWebrtcStatus(status);
        if (detail) setWebrtcDetail(detail);
      },
      onIncomingInvite: (from, invitation) => {
        setIncomingSipInvite({ from, invitation });
        showToast({
          title: `Incoming call from ${from}`,
          description: 'Click Answer in the Calling Workspace.',
          variant: 'info',
        });
      },
    });
  };

  const handleStartCall = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!normalizedE164 && !selectedLead) return;

    setResultSavedMsg(null);
    setBusyAction(true);
    try {
      const leadCustPhone =
        selectedLead && typeof selectedLead.customerId === 'object' && selectedLead.customerId
          ? selectedLead.customerId.primaryPhone
          : '';
      const useLeadId =
        selectedLead && (!normalizedE164 || normalizedE164 === normalizeDialedE164(leadCustPhone, '+91'))
          ? selectedLead._id
          : undefined;

      const call = await callService.initiateCall({
        ...(useLeadId ? { leadId: useLeadId } : {}),
        ...(normalizedE164 ? { customerNumber: normalizedE164 } : {}),
        ...(callNotes ? { notes: callNotes } : {}),
      });
      setActiveCall(call);
      setCallSeconds(0);
      showToast({
        title: call.isSimulated ? 'Simulated call started (MOCK)' : 'Call started',
        description: `Dialing ${call.customerNumber}`,
        variant: 'success',
      });
    } catch (err) {
      showToast({
        title: 'Could not start call',
        description: normalizeApiError(err).message,
        variant: 'error',
      });
    } finally {
      setBusyAction(false);
    }
  };

  const handleHangup = async () => {
    if (!activeCall) return;
    setBusyAction(true);
    try {
      if (activeCall.isSimulated) {
        const updated = await callService.simulateStatus(activeCall._id, {
          status: CALL_STATUS.COMPLETED,
          durationSeconds: Math.max(callSeconds, 5),
        });
        setActiveCall(updated);
      } else {
        const updated = await callService.hangup(activeCall._id);
        setActiveCall(updated);
      }
      showToast({ title: 'Call ended — please save the call result below', variant: 'info' });
    } catch (err) {
      showToast({
        title: 'Hang up failed',
        description: normalizeApiError(err).message,
        variant: 'error',
      });
    } finally {
      setBusyAction(false);
    }
  };

  const handleToggleHold = async () => {
    if (!activeCall) return;
    const nextHold = activeCall.status !== CALL_STATUS.ON_HOLD;
    setBusyAction(true);
    try {
      webrtcClient.setHeld(nextHold);
      const updated = await callService.toggleHold(activeCall._id, nextHold);
      setActiveCall(updated);
      showToast({ title: nextHold ? 'Call on hold' : 'Call resumed', variant: 'info' });
    } catch (err) {
      showToast({
        title: 'Hold failed',
        description: normalizeApiError(err).message,
        variant: 'error',
      });
    } finally {
      setBusyAction(false);
    }
  };

  const handleSimulateTransition = async (nextStatus: string) => {
    if (!activeCall) return;
    setBusyAction(true);
    try {
      const terminal = ['COMPLETED', 'NO_ANSWER', 'BUSY', 'FAILED', 'CANCELLED'].includes(
        nextStatus
      );
      const updated = await callService.simulateStatus(activeCall._id, {
        status: nextStatus,
        ...(terminal ? { durationSeconds: Math.max(callSeconds, 10) } : {}),
      });
      setActiveCall(updated);
    } catch (err) {
      showToast({
        title: 'Status update failed',
        description: normalizeApiError(err).message,
        variant: 'error',
      });
    } finally {
      setBusyAction(false);
    }
  };

  const handleSaveCallResult = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCall) return;

    const needsFollowUp =
      followUpRequired ||
      (FOLLOWUP_TRIGGER_OUTCOMES as readonly string[]).includes(outcome);

    if (needsFollowUp && !followUpDate) {
      showToast({
        title: 'Next follow-up date required',
        description: 'Please select a date for the next follow-up.',
        variant: 'warning',
      });
      return;
    }

    const scheduledIso =
      needsFollowUp && followUpDate
        ? new Date(`${followUpDate}T${followUpTime || '11:00'}:00`).toISOString()
        : undefined;

    setBusyAction(true);
    try {
      await callService.submitOutcome(activeCall._id, {
        outcome,
        ...(callNotes ? { notes: callNotes } : {}),
        ...(customerResponse ? { customerResponseSummary: customerResponse } : {}),
        ...(scheduledIso ? { nextFollowUpAt: scheduledIso } : {}),
        followUpPriority: FOLLOWUP_PRIORITY.MEDIUM,
      });

      setResultSavedMsg(
        scheduledIso
          ? 'Call result saved and next follow-up scheduled!'
          : 'Call result saved successfully!'
      );
      showToast({ title: 'Call result saved', variant: 'success' });
      setCallNotes('');
      setCustomerResponse('');
      setFollowUpDate('');
      setFollowUpRequired(false);
      await loadWorkspace();
    } catch (err) {
      // Preserve entered fields on failure
      showToast({
        title: 'Could not save call result',
        description: normalizeApiError(err).message,
        variant: 'error',
      });
    } finally {
      setBusyAction(false);
    }
  };

  if (user?.role === ROLES.EMPLOYEE && !user.canMakeCalls) {
    return (
      <Card>
        <EmptyState
          icon={<PhoneOff className="h-6 w-6 text-amber-600" />}
          title="Calling Not Enabled"
          description="Ask your administrator to enable calling permission on your account."
        />
      </Card>
    );
  }

  const selectedCustomer =
    selectedLead && typeof selectedLead.customerId === 'object' && selectedLead.customerId
      ? selectedLead.customerId
      : null;

  const customerCallHistory = recentCustomerCalls
    .filter((c) => (selectedLead ? c.leadId && (typeof c.leadId === 'string' ? c.leadId === selectedLead._id : c.leadId._id === selectedLead._id) : true))
    .slice(0, 4);

  return (
    <div className="space-y-5">
      {error && <ErrorBanner message={error} onRetry={loadWorkspace} />}

      {/* Clear Provider & Phone Status Bar */}
      <div className="neu-surface flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3">
        <div className="flex flex-wrap items-center gap-2.5 text-sm">
          <Radio className="h-4 w-4 text-[#38BDF8]" />
          <span className="font-bold text-[#F8FAFC]">
            {providerStatus.isSimulated
              ? 'Simulation Mode (MOCK) — Practice calls only'
              : `Live Calling (${providerStatus.activeProvider})`}
          </span>
          <Badge variant={providerStatus.isSimulated ? 'amber' : 'emerald'}>
            {providerStatus.isSimulated ? 'MOCK' : 'LIVE'}
          </Badge>
          {myExt?.assigned && (
            <Badge variant="sky">My Extension: {myExt.extension?.extensionNumber}</Badge>
          )}
          <Badge variant={webrtcStatus === 'REGISTERED' || webrtcStatus === 'IN_CALL' ? 'emerald' : 'neutral'}>
            Phone: {webrtcStatus}
          </Badge>
          {webrtcDetail && <span className="text-xs font-medium text-[#A5B4C8]">{webrtcDetail}</span>}
        </div>
        {!providerStatus.isSimulated && (
          <Button size="sm" variant="secondary" onClick={handleConnectWebRtc}>
            Connect Phone
          </Button>
        )}
      </div>

      {/* Incoming Call Banner */}
      {incomingSipInvite && (
        <Card className="border-2 border-[#3B6FF5] bg-[#3B6FF5]/10">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#38BDF8]">
                Incoming Call
              </p>
              <p className="font-display text-lg font-extrabold text-[#F8FAFC]">
                Caller: {incomingSipInvite.from}
              </p>
            </div>
            <div className="flex gap-2.5">
              <Button
                onClick={async () => {
                  try {
                    await webrtcClient.acceptInvitation(incomingSipInvite.invitation);
                    setIncomingSipInvite(null);
                  } catch (err) {
                    showToast({
                      title: 'Could not answer call',
                      description: err instanceof Error ? err.message : 'Microphone error',
                      variant: 'error',
                    });
                  }
                }}
                leftIcon={<PhoneCall className="h-4 w-4" />}
              >
                Answer
              </Button>
              <Button
                variant="danger"
                onClick={async () => {
                  await webrtcClient.rejectInvitation(incomingSipInvite.invitation);
                  setIncomingSipInvite(null);
                }}
                leftIcon={<PhoneOff className="h-4 w-4" />}
              >
                Reject
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* 3 CLEAR SECTIONS */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* SECTION A: CUSTOMER INFORMATION */}
        <Card className="lg:col-span-4 space-y-4">
          <CardHeader
            title="1. Customer Information"
            description="Review who you are calling before you dial."
            action={<User className="h-4 w-4 text-[#38BDF8]" />}
          />

          {leads.length > 0 && (
            <Select
              label="Select Customer"
              value={selectedLeadId}
              onChange={(e) => handleSelectLead(e.target.value)}
              options={leads.map((l) => {
                const cust = typeof l.customerId === 'object' && l.customerId ? l.customerId : null;
                return {
                  label: `${cust?.name || l.title} (${cust?.primaryPhone || l.leadCode})`,
                  value: l._id,
                };
              })}
            />
          )}

          {selectedLead ? (
            <div className="neu-inset space-y-2.5 rounded-2xl p-4 text-sm">
              <div className="flex justify-between gap-2">
                <span className="text-[#A5B4C8]">Customer Name</span>
                <span className="font-bold text-[#F8FAFC]">
                  {selectedCustomer?.name || selectedLead.title}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#A5B4C8]">Phone Number</span>
                <button
                  type="button"
                  onClick={() => selectedCustomer?.primaryPhone && setPhoneInput(selectedCustomer.primaryPhone)}
                  className="font-mono font-bold text-[#38BDF8] hover:underline"
                >
                  {selectedCustomer?.primaryPhone || '—'}
                </button>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#A5B4C8]">Lead Source</span>
                <span className="font-semibold text-[#F8FAFC]">{selectedLead.source}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#A5B4C8]">Lead Status</span>
                <Badge variant={getStatusVariant(selectedLead.status)}>{selectedLead.status}</Badge>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#A5B4C8]">Assigned To</span>
                <span className="font-semibold text-[#F8FAFC]">
                  {typeof selectedLead.assignedTo === 'object' && selectedLead.assignedTo
                    ? selectedLead.assignedTo.fullName
                    : user?.fullName}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#A5B4C8]">Next Follow-up</span>
                <span className="font-semibold text-[#F8FAFC]">
                  {selectedLead.nextFollowUpAt ? formatDateTime(selectedLead.nextFollowUpAt) : 'Not scheduled'}
                </span>
              </div>
            </div>
          ) : (
            <p className="neu-inset rounded-xl p-3.5 text-sm font-medium text-[#A5B4C8]">
              {loading
                ? 'Loading customers...'
                : 'No customer leads assigned. You can dial any phone number directly in Step 2.'}
            </p>
          )}

          {/* Previous Call History */}
          <div className="space-y-2 border-t border-slate-700/60/15 pt-3">
            <p className="text-xs font-bold uppercase tracking-wider text-[#A5B4C8]">
              Recent Call History
            </p>
            {customerCallHistory.length === 0 ? (
              <p className="text-xs font-medium text-[#A5B4C8]">No previous calls yet.</p>
            ) : (
              <div className="space-y-2">
                {customerCallHistory.map((c) => (
                  <div key={c._id} className="neu-elevated rounded-xl px-3 py-2 text-xs">
                    <div className="flex items-center justify-between font-bold text-[#F8FAFC]">
                      <span>{c.customerNumber}</span>
                      <span>{getFriendlyCallState(c.status)}</span>
                    </div>
                    <p className="mt-0.5 text-[#A5B4C8]">
                      {formatDateTime(c.createdAt)} {c.notes ? `• ${c.notes}` : ''}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>

        {/* SECTION B: CALLING CONTROLS */}
        <Card className="lg:col-span-4 space-y-4">
          <CardHeader
            title="2. Calling Controls"
            description="Enter or verify the phone number, then click Call."
            action={<Phone className="h-4 w-4 text-[#38BDF8]" />}
          />

          {/* Live Call Status Display */}
          <div className="neu-inset rounded-3xl p-5 text-center">
            <p className="text-xs font-bold uppercase tracking-wider text-[#A5B4C8]">
              Call Status
            </p>
            <div className="mt-2 flex justify-center">
              <Badge variant={getStatusVariant(activeCall?.status || 'NEW')}>
                {getFriendlyCallState(activeCall?.status)}
              </Badge>
            </div>
            <p className="mt-2 font-mono text-3xl font-extrabold text-[#F8FAFC]">
              {formatDuration(
                isCallEnded && activeCall ? activeCall.durationSeconds : callSeconds
              )}
            </p>
            {activeCall?.failureReason && (
              <p className="mt-1.5 text-xs font-semibold text-rose-700">{activeCall.failureReason}</p>
            )}
            <div className="mt-3">
              <CallWaveform
                active={Boolean(isCallInProgress && activeCall?.status !== CALL_STATUS.ON_HOLD)}
                color="cyan"
                bars={14}
              />
            </div>

            {isCallInProgress && (
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    const next = !muted;
                    setMuted(next);
                    webrtcClient.setMuted(next);
                  }}
                  leftIcon={muted ? <MicOff className="h-4 w-4 text-rose-700" /> : <Mic className="h-4 w-4" />}
                >
                  {muted ? 'Unmute' : 'Mute'}
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={handleToggleHold}
                  disabled={busyAction}
                  leftIcon={
                    activeCall?.status === CALL_STATUS.ON_HOLD ? (
                      <PlayCircle className="h-4 w-4" />
                    ) : (
                      <PauseCircle className="h-4 w-4" />
                    )
                  }
                >
                  {activeCall?.status === CALL_STATUS.ON_HOLD ? 'Resume' : 'Hold'}
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={handleHangup}
                  loading={busyAction}
                  leftIcon={<PhoneOff className="h-4 w-4" />}
                >
                  Hang Up
                </Button>
              </div>
            )}

            {activeCall?.isSimulated && isCallInProgress && (
              <div className="mt-3 border-t border-slate-700/60/15 pt-3">
                <p className="mb-2 text-xs font-semibold text-amber-800">
                  Practice Controls (MOCK Mode)
                </p>
                <div className="flex flex-wrap justify-center gap-1.5">
                  {[CALL_STATUS.RINGING, CALL_STATUS.ANSWERED, CALL_STATUS.BUSY, CALL_STATUS.NO_ANSWER].map(
                    (st) => (
                      <Button
                        key={st}
                        size="sm"
                        variant="secondary"
                        onClick={() => handleSimulateTransition(st)}
                      >
                        {getFriendlyCallState(st)}
                      </Button>
                    )
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Dial Pad */}
          <form onSubmit={handleStartCall} className="space-y-3">
            <div className="grid grid-cols-12 gap-2">
              <div className="col-span-4">
                <Select
                  label="Country"
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value)}
                  options={[
                    { label: '+91 (IN)', value: '+91' },
                    { label: '+1 (US)', value: '+1' },
                    { label: '+44 (UK)', value: '+44' },
                    { label: '+971 (AE)', value: '+971' },
                    { label: 'Custom', value: '' },
                  ]}
                />
              </div>
              <div className="col-span-8">
                <Input
                  label="Phone Number"
                  placeholder="9876543210"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  className="font-mono text-base font-bold"
                />
              </div>
            </div>

            {phoneError && <p className="text-xs font-semibold text-rose-700">{phoneError}</p>}

            <div className="grid grid-cols-3 gap-2">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', '+', '0', '#'].map((digit) => (
                <button
                  key={digit}
                  type="button"
                  aria-label={`Dial ${digit}`}
                  onClick={() => setPhoneInput((prev) => `${prev}${digit}`)}
                  className="neu-elevated h-10 rounded-xl font-mono text-base font-bold text-[#F8FAFC] transition hover:text-[#3B6FF5] active:scale-95"
                >
                  {digit}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => setPhoneInput((prev) => prev.slice(0, -1))}
                disabled={!phoneInput}
              >
                Backspace
              </Button>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => setPhoneInput('')}
                disabled={!phoneInput}
              >
                Clear
              </Button>
            </div>

            <Button
              type="submit"
              size="lg"
              className="w-full"
              disabled={isCallInProgress || !normalizedE164}
              loading={busyAction}
              leftIcon={<PhoneCall className="h-4 w-4" />}
            >
              {providerStatus.isSimulated ? 'Call Customer (Mock)' : 'Call Customer'}
            </Button>
          </form>
        </Card>

        {/* SECTION C: CALL RESULT AND NEXT ACTION */}
        <Card className="lg:col-span-4 space-y-4">
          <CardHeader
            title="3. What happened during this call?"
            description="Record the result and schedule the next follow-up."
            action={<CalendarClock className="h-4 w-4 text-[#38BDF8]" />}
          />

          {resultSavedMsg && (
            <div className="space-y-3 rounded-2xl border border-emerald-600/35 bg-emerald-500/15 p-4">
              <div className="flex items-center gap-2 font-bold text-emerald-900">
                <CheckCircle2 className="h-5 w-5" />
                <span>{resultSavedMsg}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link to="/follow-ups">
                  <Button size="sm" rightIcon={<ArrowRight className="h-3.5 w-3.5" />}>
                    Go to Follow-ups
                  </Button>
                </Link>
              </div>
            </div>
          )}

          {!activeCall ? (
            <div className="neu-inset rounded-2xl p-6 text-center text-sm font-medium text-[#A5B4C8]">
              Start and finish a call in Step 2, then record the call result here.
            </div>
          ) : (
            <form onSubmit={handleSaveCallResult} className="space-y-3.5">
              <Select
                label="Call Outcome"
                value={outcome}
                onChange={(e) => {
                  const val = e.target.value;
                  setOutcome(val);
                  if ((FOLLOWUP_TRIGGER_OUTCOMES as readonly string[]).includes(val)) {
                    setFollowUpRequired(true);
                  }
                }}
                options={OUTCOME_OPTIONS}
              />

              <Input
                label="Customer Response"
                placeholder="e.g. Wants pricing details on Thursday"
                value={customerResponse}
                onChange={(e) => setCustomerResponse(e.target.value)}
              />

              <Input
                label="Call Notes"
                placeholder="Write key points from the call..."
                value={callNotes}
                onChange={(e) => setCallNotes(e.target.value)}
              />

              <div className="space-y-2 rounded-2xl neu-inset p-3.5">
                <p className="text-xs font-bold text-[#F8FAFC]">Follow-up Required?</p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setFollowUpRequired(true)}
                    className={`flex-1 rounded-xl py-2 text-xs font-bold transition ${
                      followUpRequired
                        ? 'bg-[#3B6FF5] text-white'
                        : 'neu-elevated text-[#A5B4C8]'
                    }`}
                  >
                    Yes
                  </button>
                  <button
                    type="button"
                    onClick={() => setFollowUpRequired(false)}
                    className={`flex-1 rounded-xl py-2 text-xs font-bold transition ${
                      !followUpRequired
                        ? 'bg-[#3B6FF5] text-white'
                        : 'neu-elevated text-[#A5B4C8]'
                    }`}
                  >
                    No
                  </button>
                </div>

                {followUpRequired && (
                  <div className="grid gap-2 pt-2 sm:grid-cols-2">
                    <Input
                      label="Next Follow-up Date"
                      type="date"
                      required
                      value={followUpDate}
                      onChange={(e) => setFollowUpDate(e.target.value)}
                    />
                    <Input
                      label="Time"
                      type="time"
                      required
                      value={followUpTime}
                      onChange={(e) => setFollowUpTime(e.target.value)}
                    />
                  </div>
                )}
              </div>

              <Button
                type="submit"
                size="lg"
                className="w-full"
                loading={busyAction}
                leftIcon={<CheckCircle2 className="h-4 w-4" />}
              >
                Save Call Result
              </Button>
            </form>
          )}
        </Card>
      </div>
    </div>
  );
};
