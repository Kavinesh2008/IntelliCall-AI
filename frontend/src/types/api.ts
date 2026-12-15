import type {
  AccountStatus,
  BranchStatus,
  CallStatus,
  LeadStatus,
  OrganizationStatus,
  TeamStatus,
  UserRole,
  WorkStatus,
} from '../constants/enums';

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage?: boolean;
  hasPrevPage?: boolean;
}

export interface ApiEnvelope<T> {
  success: boolean;
  statusCode: number;
  message: string;
  data: T;
  meta?: PaginationMeta;
}

export interface ApiValidationDetail {
  field?: string;
  location?: string;
  message: string;
}

export interface AuthUser {
  id: string;
  _id?: string;
  employeeId?: string | null;
  fullName: string;
  username?: string | null;
  email: string;
  phone?: string | null;
  role: UserRole;
  organizationId: string | null;
  organizationName?: string | null;
  branchId: string | null;
  branchName?: string | null;
  branchCode?: string | null;
  teamId?: string | null;
  designation?: string | null;
  joiningDate?: string | null;
  workStatus?: WorkStatus | null;
  isAvailableForLeads?: boolean;
  canMakeCalls?: boolean;
  isDemoAccount?: boolean;
  emailVerified?: boolean;
  invitationStatus?: 'PENDING' | 'ACCEPTED' | 'EXPIRED';
  invitationSentAt?: string | null;
  invitationAcceptedAt?: string | null;
  invitationExpiresAt?: string | null;
  createdBy?: string | { _id: string; fullName: string; email: string } | null;
  invitationDelivery?: {
    sent: boolean;
    provider: string;
    reason?: string | null;
    inviteUrl?: string;
  };
  maxLeadCapacity?: number;
  activeLeadCount?: number;
  extensionNumber?: string | null;
  extensionId?: string | null;
  skills?: string[];
  languages?: string[];
  status: AccountStatus;
  lastLoginAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface Organization {
  _id: string;
  id?: string;
  name: string;
  code: string;
  industry?: string;
  contactEmail: string;
  contactPhone: string;
  website?: string | null;
  status: OrganizationStatus;
  address?: {
    street?: string;
    city?: string;
    state?: string;
    country?: string;
    postalCode?: string;
  };
  settings?: {
    defaultTimezone?: string;
    workingDays?: string[];
    workingHours?: { start?: string; end?: string };
    callRecordingEnabled?: boolean;
    recordingRetentionDays?: number;
    allowAutoLeadAssignment?: boolean;
    defaultMaxLeadsPerTelecaller?: number;
  };
  subscription?: {
    plan?: string;
    status?: string;
    billingCycle?: string;
  };
  limits?: {
    maxBranches?: number;
    maxEmployees?: number;
    maxTeams?: number;
    maxMonthlyCalls?: number;
  };
  createdAt: string;
}

export interface Branch {
  _id: string;
  organizationId: string;
  name: string;
  code: string;
  email?: string | null;
  phone: string;
  status: BranchStatus;
  adminId?: { _id: string; fullName: string; email: string; employeeId?: string } | string | null;
  managerId?: { _id: string; fullName: string; email: string; employeeId?: string } | string | null;
  timezone?: string;
  workingDays?: string[];
  workingHours?: { start?: string; end?: string };
  address?: {
    street?: string;
    city?: string;
    state?: string;
    country?: string;
    postalCode?: string;
  };
  settings?: {
    callRecordingEnabled?: boolean;
    allowAutoLeadAssignment?: boolean;
    maxLeadsPerTelecaller?: number;
  };
  createdAt: string;
}

export interface Team {
  _id: string;
  organizationId: string;
  branchId: { _id: string; name: string; code: string } | string;
  name: string;
  code: string;
  description?: string | null;
  status: TeamStatus;
  teamLeaderId?: { _id: string; fullName: string; email: string; employeeId?: string } | string | null;
  capacity?: {
    maxMembers?: number;
    maxActiveLeads?: number;
  };
  workingDays?: string[];
  workingHours?: { start?: string; end?: string };
  leadDistribution?: {
    autoDistributionEnabled?: boolean;
    strategy?: string;
  };
  createdAt: string;
}

export interface Customer {
  _id: string;
  customerCode: string;
  organizationId: string;
  branchId: string;
  assignedTo?: { _id: string; fullName: string; email: string; employeeId?: string } | string | null;
  name: string;
  primaryPhone: string;
  alternatePhone?: string | null;
  email?: string | null;
  company?: string | null;
  location?: string | null;
  address?: {
    street?: string;
    city?: string;
    state?: string;
    country?: string;
    postalCode?: string;
  };
  source: string;
  customerType: string;
  status: string;
  tags: string[];
  preferences?: {
    preferredLanguage?: string;
    preferredCallTime?: string;
    preferredChannel?: string;
    doNotDisturb?: boolean;
  };
  duplicateReviewStatus?: string;
  potentialDuplicateOf?: Customer | string | null;
  notes?: Array<{ _id?: string; content: string; createdBy?: string; createdAt: string }>;
  timeline?: Array<{ _id?: string; type: string; summary: string; createdAt: string }>;
  createdAt: string;
  updatedAt: string;
}

export interface Lead {
  _id: string;
  leadCode: string;
  organizationId: string;
  branchId: string;
  customerId: { _id: string; customerCode: string; name: string; primaryPhone: string; email?: string; company?: string } | string;
  title: string;
  source: string;
  category?: string;
  priority: string;
  status: LeadStatus;
  assignedTo?: { _id: string; fullName: string; email: string; employeeId?: string } | string | null;
  assignedTeamId?: string | null;
  expectedValue?: number;
  requiredSkills?: string[];
  preferredLanguage?: string;
  priorityScore?: number;
  priorityExplanation?: string;
  lastContactedAt?: string | null;
  nextFollowUpAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CallRecord {
  _id: string;
  callCode: string;
  failureReason?: string | null;
  organizationId: string;
  branchId: string;
  leadId?: { _id: string; leadCode: string; title: string; status: string } | string | null;
  customerId?: { _id: string; customerCode: string; name: string; primaryPhone: string } | string | null;
  callerId?: { _id: string; fullName: string; email: string; employeeId?: string } | string | null;
  calleeUserId?: { _id: string; fullName: string; email: string; employeeId?: string } | string | null;
  callerExtension?: string | null;
  calleeExtension?: string | null;
  callCategory?: 'MOCK' | 'INTERNAL_WEBRTC' | 'PSTN_EXTERNAL';
  direction: 'OUTBOUND' | 'INBOUND' | 'INTERNAL';
  provider: 'MOCK' | 'ASTERISK' | 'EXOTEL';
  isSimulated: boolean;
  providerCallSid: string;
  callerNumber: string;
  customerNumber: string;
  status: CallStatus;
  outcome?: string | null;
  durationSeconds: number;
  recordingEnabled?: boolean;
  recordingConsent?: boolean;
  recordingStatus?: string;
  notes?: string | null;
  customerResponseSummary?: string | null;
  startedAt?: string | null;
  endedAt?: string | null;
  createdAt: string;
}

export interface ExtensionRecord {
  _id: string;
  organizationId: string;
  branchId: { _id: string; code: string; name: string } | string;
  userId?: { _id: string; employeeId?: string; fullName: string; email: string; role: string } | string | null;
  extensionNumber: string;
  sipUsername: string;
  displayName?: string | null;
  webrtcEnabled: boolean;
  status: 'ACTIVE' | 'INACTIVE';
  createdAt: string;
}

export interface MyExtensionCredentials {
  assigned: boolean;
  extension: {
    id: string;
    extensionNumber: string;
    sipUsername: string;
    sipSecret: string;
    displayName: string;
    webrtcEnabled: boolean;
    status: string;
  } | null;
  webrtc: {
    activeProvider: string;
    wssUrl: string | null;
    sipDomain: string | null;
    stunServers: string[];
    dtlsSrtpEnabled: boolean;
    centralOutboundNumber: string | null;
  };
}

export interface TelephonyConfigRecord {
  _id: string;
  organizationId: string;
  activeProvider: 'MOCK' | 'ASTERISK' | 'EXOTEL';
  asterisk: {
    host: string;
    ariBaseUrl: string;
    ariUsername: string;
    hasAriPassword?: boolean;
    ariAppName: string;
    amiPort: number;
    amiUsername: string;
    hasAmiPassword?: boolean;
    wssUrl: string;
    sipDomain: string;
    stunServers: string[];
    contextInternal: string;
    contextInbound: string;
    contextOutbound: string;
    dtlsSrtpEnabled: boolean;
    hasWebhookSecret?: boolean;
    connectionStatus: string;
    lastTestedAt?: string | null;
    lastTestMessage?: string | null;
  };
  sipTrunk: {
    configured: boolean;
    providerName: string;
    sipHost: string;
    sipUsername: string;
    hasSipPassword?: boolean;
    status: string;
  };
  centralInboundNumber: {
    number: string;
    label: string;
    isActive: boolean;
    routingMode: string;
    defaultBranchId?: string | null;
    callerIdName?: string;
  };
  centralOutboundNumber: {
    number: string;
    label: string;
    isActive: boolean;
    routingMode: string;
    defaultBranchId?: string | null;
    callerIdName?: string;
  };
  recording: {
    enabledForInternal: boolean;
    enabledForExternal: boolean;
    storageAdapter: string;
    retentionDays: number;
  };
}

export interface FollowUpRecord {
  _id: string;
  organizationId: string;
  branchId: string;
  leadId: { _id: string; leadCode: string; title: string; status: string } | string;
  customerId?: { _id: string; customerCode: string; name: string; primaryPhone: string } | string | null;
  callId?: string | null;
  assignedTo?: { _id: string; fullName: string; email: string; employeeId?: string } | string | null;
  scheduledAt: string;
  priority: string;
  status: string;
  outcome?: string | null;
  notes?: string | null;
  completionNotes?: string | null;
  completedAt?: string | null;
  escalatedTo?: string | null;
  createdAt: string;
}

export interface TaskRecord {
  _id: string;
  taskCode?: string;
  organizationId: string;
  branchId: string;
  assignedTo?: { _id: string; fullName: string; email: string; employeeId?: string } | string | null;
  createdBy?: { _id: string; fullName: string; email: string } | string | null;
  relatedLeadId?: { _id: string; leadCode: string; title: string } | string | null;
  relatedCustomerId?: { _id: string; customerCode: string; name: string } | string | null;
  title: string;
  description?: string | null;
  priority: string;
  status: string;
  dueDate: string;
  comments?: Array<{ _id?: string; content: string; authorId?: { fullName?: string } | string; createdAt: string }>;
  createdAt: string;
}

export interface CallAnalysisRecord {
  _id: string;
  callId: { _id: string; callCode: string; direction: string; durationSeconds: number; isSimulated: boolean; createdAt: string } | string;
  customerId?: { _id: string; name: string; customerCode: string } | string | null;
  status: string;
  isSimulated?: boolean;
  provider?: string;
  transcript?: string | null;
  summary?: string | null;
  sentiment?: string | null;
  sentimentScore?: number | null;
  customerIntent?: string | null;
  requirements?: string[];
  objections?: string[];
  promisedActions?: string[];
  recommendedNextAction?: string | null;
  suggestedOutcome?: string | null;
  qualityScore?: number | null;
  failureReason?: string | null;
  createdAt: string;
}

export interface NotificationRecord {
  _id: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  entityType?: string;
  entityId?: string;
  createdAt: string;
}

export interface AuditLogRecord {
  _id: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  actorId?: { _id: string; fullName: string; email: string; role: string } | string | null;
  actorRole?: string;
  branchId?: string | null;
  ipAddress?: string | null;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface PerformanceMetrics {
  totalAssignedLeads: number;
  leadsContacted: number;
  interestedLeads: number;
  convertedLeads: number;
  lostLeads: number;
  totalCalls: number;
  answeredCalls: number;
  completedCalls: number;
  failedCalls: number;
  totalTalkTimeSeconds: number;
  avgCallDurationSeconds: number;
  totalFollowUps: number;
  completedFollowUps: number;
  overdueFollowUps: number;
  conversionRatePercent: number;
  followUpCompletionRatePercent: number;
}
