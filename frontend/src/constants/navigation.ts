import type { LucideIcon } from 'lucide-react';
import {
  Bell,
  Building2,
  CalendarClock,
  CheckSquare,
  FileSpreadsheet,
  GitBranch,
  History,
  LayoutDashboard,
  MapPin,
  PhoneCall,
  Radio,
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
  iconColor: string;
  roles: UserRole[];
  section: 'CORE' | 'OPERATIONS' | 'INTELLIGENCE' | 'ADMINISTRATION' | 'ACCOUNT';
}

const ALL_ROLES: UserRole[] = [
  ROLES.SUPER_ADMIN,
  ROLES.BRANCH_ADMIN,
  ROLES.BRANCH_MANAGER,
  ROLES.TEAM_LEADER,
  ROLES.TELECALLER,
  ROLES.EMPLOYEE,
];

const OPS_ROLES: UserRole[] = [
  ROLES.BRANCH_ADMIN,
  ROLES.BRANCH_MANAGER,
  ROLES.TEAM_LEADER,
  ROLES.TELECALLER,
  ROLES.EMPLOYEE,
];

const DIALER_ROLES: UserRole[] = [
  ROLES.TELECALLER,
  ROLES.EMPLOYEE,
];

const RECORDING_ROLES: UserRole[] = [
  ROLES.BRANCH_ADMIN,
  ROLES.BRANCH_MANAGER,
  ROLES.TEAM_LEADER,
  ROLES.TELECALLER,
];

const TEAM_MENU_ROLES: UserRole[] = [
  ROLES.BRANCH_ADMIN,
  ROLES.BRANCH_MANAGER,
  ROLES.TEAM_LEADER,
];

const EMP_ADMIN_ROLES: UserRole[] = [
  ROLES.SUPER_ADMIN,
  ROLES.BRANCH_ADMIN,
  ROLES.BRANCH_MANAGER,
];

const BRANCH_PAGE_ROLES: UserRole[] = [ROLES.SUPER_ADMIN];

export const NAV_ITEMS: NavItem[] = [
  { label: 'Workspace Dashboard', path: '/dashboard', icon: LayoutDashboard, iconColor: 'text-[#9275F5]', roles: ALL_ROLES, section: 'CORE' },

  { label: 'Calling Workspace', path: '/calls', icon: PhoneCall, iconColor: 'text-[#23C6B7]', roles: DIALER_ROLES, section: 'OPERATIONS' },
  { label: 'Call Activity & History', path: '/call-history', icon: History, iconColor: 'text-[#38BDF8]', roles: RECORDING_ROLES, section: 'OPERATIONS' },
  { label: 'Lead Management', path: '/leads', icon: GitBranch, iconColor: 'text-[#9275F5]', roles: OPS_ROLES, section: 'OPERATIONS' },
  { label: 'Customer Directory', path: '/customers', icon: Users, iconColor: 'text-[#35C98A]', roles: OPS_ROLES, section: 'OPERATIONS' },
  { label: 'Scheduled Follow-ups', path: '/follow-ups', icon: CalendarClock, iconColor: 'text-[#F5B94C]', roles: OPS_ROLES, section: 'OPERATIONS' },
  { label: 'Assigned Tasks', path: '/tasks', icon: CheckSquare, iconColor: 'text-[#35C98A]', roles: [ROLES.EMPLOYEE], section: 'OPERATIONS' },

  { label: 'Business Performance Reports', path: '/reports', icon: FileSpreadsheet, iconColor: 'text-[#38BDF8]', roles: OPS_ROLES, section: 'INTELLIGENCE' },

  { label: 'Branch Management', path: '/branches', icon: MapPin, iconColor: 'text-[#23C6B7]', roles: BRANCH_PAGE_ROLES, section: 'ADMINISTRATION' },
  { label: 'Employees & Access Management', path: '/employees', icon: UserCheck, iconColor: 'text-[#38BDF8]', roles: EMP_ADMIN_ROLES, section: 'ADMINISTRATION' },
  { label: 'Team Management', path: '/teams', icon: UsersRound, iconColor: 'text-[#9275F5]', roles: TEAM_MENU_ROLES, section: 'ADMINISTRATION' },
  { label: 'Central Telephony Configuration', path: '/telephony-config', icon: Radio, iconColor: 'text-[#35C98A]', roles: [ROLES.SUPER_ADMIN], section: 'ADMINISTRATION' },
  { label: 'Organization Settings', path: '/organizations', icon: Building2, iconColor: 'text-[#F5B94C]', roles: [ROLES.SUPER_ADMIN], section: 'ADMINISTRATION' },
  { label: 'Security & Activity Logs', path: '/audit-logs', icon: ShieldCheck, iconColor: 'text-[#F16D7A]', roles: [ROLES.SUPER_ADMIN, ROLES.BRANCH_ADMIN, ROLES.BRANCH_MANAGER], section: 'ADMINISTRATION' },

  { label: 'Notifications', path: '/notifications', icon: Bell, iconColor: 'text-[#F5B94C]', roles: OPS_ROLES, section: 'ACCOUNT' },
  { label: 'My Profile', path: '/profile', icon: UserCircle, iconColor: 'text-[#38BDF8]', roles: ALL_ROLES, section: 'ACCOUNT' },
  { label: 'Account Settings', path: '/settings', icon: Settings, iconColor: 'text-[#A9B7CA]', roles: ALL_ROLES, section: 'ACCOUNT' },
];

export const ROUTE_TITLES: Record<string, { title: string; subtitle: string }> = {
  '/dashboard': { title: 'Workspace Overview', subtitle: 'Operational snapshot scoped to your role and branch' },
  '/organizations': { title: 'Organization Management', subtitle: 'Configure tenant profile, limits, settings, and status' },
  '/telephony-config': { title: 'Central Telephony & Asterisk PBX', subtitle: 'Central inbound/outbound numbers, Asterisk ARI/WSS, and employee extensions' },
  '/branches': { title: 'Branch Management', subtitle: 'Multi-branch structure, working hours, and managers' },
  '/employees': { title: 'Employee Directory', subtitle: 'Role hierarchy, branch assignment, workload, and status' },
  '/teams': { title: 'Team Management', subtitle: 'Manage pods, team leaders, capacity, and members' },
  '/customers': { title: 'Customer Directory', subtitle: 'Verified customer profiles, interaction timelines, and CSV management' },
  '/leads': { title: 'Lead Management', subtitle: 'Lead lifecycle, assignment tracking, and conversion pipeline' },
  '/calls': { title: 'Calling Workspace', subtitle: 'Live call console, keypad dialing, waveform monitor, and disposition logging' },
  '/call-history': { title: 'Call Activity & History', subtitle: 'Monitor call outcomes, durations, and authorized audio recordings' },
  '/follow-ups': { title: 'Scheduled Customer Follow-ups', subtitle: 'Interactive Month/Week/Day calendar and overdue callback queue' },
  '/tasks': { title: 'Assigned Tasks', subtitle: 'Personal action items, priorities, and completion progress' },
  '/ai-intelligence': { title: 'AI Conversation Intelligence', subtitle: 'Transcripts, summaries, sentiment, and objections' },
  '/customer-memory': { title: 'Smart Customer Memory', subtitle: 'Traceable preferences, commitments, and interaction briefs' },
  '/analytics': { title: 'Performance Analytics', subtitle: 'Real operational call, lead, and follow-up telemetry' },
  '/performance': { title: 'My Performance Scorecard', subtitle: 'Individual conversion, talk time, and follow-up formulas' },
  '/reports': { title: 'Business Performance Reports', subtitle: 'Role-scoped conversion metrics and CSV/Excel/PDF exports' },
  '/notifications': { title: 'Notifications', subtitle: 'Real-time alerts for lead assignments, deadlines, and calls' },
  '/audit-logs': { title: 'Security & Activity Logs', subtitle: 'Immutable governance log across organization and branch actions' },
  '/profile': { title: 'My Profile', subtitle: 'Account identity, scope assignment, and availability' },
  '/settings': { title: 'Account Settings', subtitle: 'Password management and workspace preferences' },
};
