import type { LucideIcon } from 'lucide-react';
import {
  Activity,
  BarChart3,
  Bell,
  Brain,
  Building2,
  CalendarClock,
  CheckSquare,
  Database,
  FileSpreadsheet,
  GitBranch,
  History,
  LayoutDashboard,
  MapPin,
  PhoneCall,
  Settings,
  ShieldCheck,
  UserCheck,
  UserCircle,
  Users,
  UsersRound,
} from 'lucide-react';
import { ROLES, type UserRole } from './enums';

export interface NavItem {
  label: string;
  path: string;
  icon: LucideIcon;
  roles: UserRole[];
  section: 'CORE' | 'OPERATIONS' | 'INTELLIGENCE' | 'ADMINISTRATION' | 'ACCOUNT';
}

const ALL_ROLES: UserRole[] = [
  ROLES.SUPER_ADMIN,
  ROLES.BRANCH_MANAGER,
  ROLES.TEAM_LEADER,
  ROLES.TELECALLER,
  ROLES.EMPLOYEE,
];

const OPS_ROLES: UserRole[] = [
  ROLES.SUPER_ADMIN,
  ROLES.BRANCH_MANAGER,
  ROLES.TEAM_LEADER,
  ROLES.TELECALLER,
];

const MGMT_ROLES: UserRole[] = [
  ROLES.SUPER_ADMIN,
  ROLES.BRANCH_MANAGER,
  ROLES.TEAM_LEADER,
];

export const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, roles: ALL_ROLES, section: 'CORE' },

  { label: 'Calling Workspace', path: '/calls', icon: PhoneCall, roles: OPS_ROLES, section: 'OPERATIONS' },
  { label: 'Call History', path: '/call-history', icon: History, roles: OPS_ROLES, section: 'OPERATIONS' },
  { label: 'Leads', path: '/leads', icon: GitBranch, roles: OPS_ROLES, section: 'OPERATIONS' },
  { label: 'Customers', path: '/customers', icon: Users, roles: OPS_ROLES, section: 'OPERATIONS' },
  { label: 'Follow-ups', path: '/follow-ups', icon: CalendarClock, roles: OPS_ROLES, section: 'OPERATIONS' },
  { label: 'Tasks', path: '/tasks', icon: CheckSquare, roles: ALL_ROLES, section: 'OPERATIONS' },

  { label: 'AI Intelligence', path: '/ai-intelligence', icon: Brain, roles: OPS_ROLES, section: 'INTELLIGENCE' },
  { label: 'Customer Memory', path: '/customer-memory', icon: Database, roles: OPS_ROLES, section: 'INTELLIGENCE' },
  { label: 'Analytics', path: '/analytics', icon: BarChart3, roles: ALL_ROLES, section: 'INTELLIGENCE' },
  { label: 'Performance', path: '/performance', icon: Activity, roles: ALL_ROLES, section: 'INTELLIGENCE' },
  { label: 'BI Reports', path: '/reports', icon: FileSpreadsheet, roles: MGMT_ROLES, section: 'INTELLIGENCE' },

  { label: 'Organizations', path: '/organizations', icon: Building2, roles: [ROLES.SUPER_ADMIN], section: 'ADMINISTRATION' },
  { label: 'Branches', path: '/branches', icon: MapPin, roles: MGMT_ROLES, section: 'ADMINISTRATION' },
  { label: 'Employees', path: '/employees', icon: UserCheck, roles: MGMT_ROLES, section: 'ADMINISTRATION' },
  { label: 'Teams', path: '/teams', icon: UsersRound, roles: OPS_ROLES, section: 'ADMINISTRATION' },
  { label: 'Audit Logs', path: '/audit-logs', icon: ShieldCheck, roles: [ROLES.SUPER_ADMIN, ROLES.BRANCH_MANAGER], section: 'ADMINISTRATION' },

  { label: 'Notifications', path: '/notifications', icon: Bell, roles: ALL_ROLES, section: 'ACCOUNT' },
  { label: 'Profile', path: '/profile', icon: UserCircle, roles: ALL_ROLES, section: 'ACCOUNT' },
  { label: 'Settings', path: '/settings', icon: Settings, roles: ALL_ROLES, section: 'ACCOUNT' },
];

export const ROUTE_TITLES: Record<string, { title: string; subtitle: string }> = {
  '/dashboard': { title: 'Workspace Overview', subtitle: 'Operational snapshot scoped to your role and branch' },
  '/organizations': { title: 'Organization Management', subtitle: 'Configure tenant profile, limits, settings, and status' },
  '/branches': { title: 'Branch Management', subtitle: 'Multi-branch structure, working hours, and managers' },
  '/employees': { title: 'Employee Directory', subtitle: 'Role hierarchy, branch assignment, workload, and status' },
  '/teams': { title: 'Team Management', subtitle: 'Manage pods, team leaders, capacity, and members' },
  '/customers': { title: 'Customer CRM', subtitle: 'Verified customer directory, CSV workflows, and timelines' },
  '/leads': { title: 'Lead Management', subtitle: 'Lead lifecycle, distribution engine, and conversion pipeline' },
  '/calls': { title: 'Telecalling Workspace', subtitle: 'Live call console, pre-call memory, and outcome logging' },
  '/call-history': { title: 'Call History & Recordings', subtitle: 'Audit call logs and authorized recording access' },
  '/follow-ups': { title: 'Follow-up Schedule', subtitle: 'Upcoming callbacks, overdue items, and escalations' },
  '/tasks': { title: 'Tasks & Productivity', subtitle: 'Action items, team deadlines, and progress notes' },
  '/ai-intelligence': { title: 'AI Conversation Intelligence', subtitle: 'Transcripts, summaries, sentiment, and objections' },
  '/customer-memory': { title: 'Smart Customer Memory', subtitle: 'Traceable preferences, commitments, and interaction briefs' },
  '/analytics': { title: 'Performance Analytics', subtitle: 'Real operational call, lead, and follow-up telemetry' },
  '/performance': { title: 'My Performance Scorecard', subtitle: 'Individual conversion, talk time, and follow-up formulas' },
  '/reports': { title: 'Reports & Business Intelligence', subtitle: 'Cross-branch benchmarks and formula-safe CSV exports' },
  '/notifications': { title: 'Notifications', subtitle: 'Operational alerts for assignments, deadlines, and calls' },
  '/audit-logs': { title: 'Security & Audit Logs', subtitle: 'Immutable governance log (credentials masked)' },
  '/profile': { title: 'My Profile', subtitle: 'Account identity, scope assignment, and availability' },
  '/settings': { title: 'Account Settings', subtitle: 'Password management and workspace preferences' },
};
