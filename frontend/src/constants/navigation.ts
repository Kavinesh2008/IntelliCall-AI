import type { LucideIcon } from 'lucide-react';
import {
  BarChart3,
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
  ShieldAlert,
  UserCheck,
  UserCircle,
  Users,
  UsersRound,
} from 'lucide-react';
import { ROLES, type UserRole } from './enums';
import { PERMISSIONS, type Permission } from './permissions';

export interface NavItem {
  label: string;
  path: string;
  icon: LucideIcon;
  iconColor: string;
  roles: UserRole[];
  permission?: Permission;
  section: 'CORE' | 'OPERATIONS' | 'INTELLIGENCE' | 'ADMINISTRATION' | 'ACCOUNT';
}

const ALL_NAV_ROLES: UserRole[] = [
  ROLES.SUPER_ADMIN,
  ROLES.BRANCH_ADMIN,
  ROLES.BRANCH_MANAGER,
  ROLES.TEAM_LEADER,
  ROLES.TELECALLER,
  ROLES.EMPLOYEE,
];

export const NAV_ITEMS: NavItem[] = [
  // Core Overview
  { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, iconColor: 'text-[#3B6FF5]', roles: ALL_NAV_ROLES, section: 'CORE' },

  // Super Admin Organization Administration
  { label: 'Branch Management', path: '/branches', icon: MapPin, iconColor: 'text-[#0891B2]', roles: [ROLES.SUPER_ADMIN], permission: PERMISSIONS.MANAGE_BRANCHES, section: 'ADMINISTRATION' },
  { label: 'Branch Admins', path: '/branch-admins', icon: UserCheck, iconColor: 'text-[#3B6FF5]', roles: [ROLES.SUPER_ADMIN], permission: PERMISSIONS.MANAGE_BRANCH_ADMINS, section: 'ADMINISTRATION' },
  { label: 'Organization Settings', path: '/organizations', icon: Building2, iconColor: 'text-[#7C6FF6]', roles: [ROLES.SUPER_ADMIN], permission: PERMISSIONS.MANAGE_ORGANIZATION, section: 'ADMINISTRATION' },
  { label: 'Telephony Config', path: '/telephony-config', icon: Radio, iconColor: 'text-[#0891B2]', roles: [ROLES.SUPER_ADMIN], permission: PERMISSIONS.MANAGE_TELEPHONY, section: 'ADMINISTRATION' },
  { label: 'Audit Logs', path: '/audit-logs', icon: ShieldAlert, iconColor: 'text-[#F43F5E]', roles: [ROLES.SUPER_ADMIN], permission: PERMISSIONS.VIEW_AUDIT_LOGS, section: 'ADMINISTRATION' },

  // Staff & Team Management
  { label: 'Employees', path: '/employees', icon: Users, iconColor: 'text-[#10B981]', roles: [ROLES.SUPER_ADMIN, ROLES.BRANCH_ADMIN, ROLES.BRANCH_MANAGER], permission: PERMISSIONS.MANAGE_EMPLOYEES, section: 'OPERATIONS' },
  { label: 'Teams', path: '/teams', icon: UsersRound, iconColor: 'text-[#7C6FF6]', roles: [ROLES.SUPER_ADMIN, ROLES.BRANCH_ADMIN, ROLES.BRANCH_MANAGER, ROLES.TEAM_LEADER], permission: PERMISSIONS.MANAGE_TEAMS, section: 'OPERATIONS' },

  // CRM, Calling & Tasks
  { label: 'Leads', path: '/leads', icon: GitBranch, iconColor: 'text-[#7C6FF6]', roles: [ROLES.SUPER_ADMIN, ROLES.BRANCH_ADMIN, ROLES.BRANCH_MANAGER, ROLES.TEAM_LEADER, ROLES.TELECALLER], permission: PERMISSIONS.VIEW_LEADS, section: 'OPERATIONS' },
  { label: 'Customers', path: '/customers', icon: Users, iconColor: 'text-[#10B981]', roles: [ROLES.BRANCH_ADMIN, ROLES.BRANCH_MANAGER, ROLES.TELECALLER], permission: PERMISSIONS.VIEW_CUSTOMERS, section: 'OPERATIONS' },
  { label: 'Calling Workspace', path: '/calls', icon: PhoneCall, iconColor: 'text-[#0891B2]', roles: [ROLES.TELECALLER, ROLES.EMPLOYEE], permission: PERMISSIONS.MAKE_CALLS, section: 'OPERATIONS' },
  { label: 'Follow-ups', path: '/follow-ups', icon: CalendarClock, iconColor: 'text-[#F59E0B]', roles: [ROLES.BRANCH_ADMIN, ROLES.BRANCH_MANAGER, ROLES.TEAM_LEADER, ROLES.TELECALLER], permission: PERMISSIONS.MANAGE_FOLLOWUPS, section: 'OPERATIONS' },
  { label: 'Call History', path: '/call-history', icon: History, iconColor: 'text-[#3B6FF5]', roles: [ROLES.SUPER_ADMIN, ROLES.BRANCH_ADMIN, ROLES.BRANCH_MANAGER, ROLES.TEAM_LEADER, ROLES.TELECALLER], permission: PERMISSIONS.VIEW_CALL_HISTORY, section: 'OPERATIONS' },
  { label: 'My Tasks', path: '/tasks', icon: CheckSquare, iconColor: 'text-[#10B981]', roles: [ROLES.EMPLOYEE], permission: PERMISSIONS.VIEW_TASKS, section: 'OPERATIONS' },
  { label: 'Notifications', path: '/notifications', icon: Bell, iconColor: 'text-[#F59E0B]', roles: [ROLES.EMPLOYEE], permission: PERMISSIONS.VIEW_NOTIFICATIONS, section: 'OPERATIONS' },

  // Intelligence & Reports
  { label: 'Performance', path: '/analytics', icon: BarChart3, iconColor: 'text-[#7C6FF6]', roles: [ROLES.SUPER_ADMIN, ROLES.BRANCH_MANAGER, ROLES.TEAM_LEADER, ROLES.TELECALLER], permission: PERMISSIONS.VIEW_ANALYTICS, section: 'INTELLIGENCE' },
  { label: 'Reports', path: '/reports', icon: FileSpreadsheet, iconColor: 'text-[#3B6FF5]', roles: [ROLES.SUPER_ADMIN, ROLES.BRANCH_ADMIN, ROLES.BRANCH_MANAGER, ROLES.TEAM_LEADER], permission: PERMISSIONS.VIEW_REPORTS, section: 'INTELLIGENCE' },

  // Account
  { label: 'My Profile', path: '/profile', icon: UserCircle, iconColor: 'text-[#3B6FF5]', roles: ALL_NAV_ROLES, section: 'ACCOUNT' },
  { label: 'Settings', path: '/settings', icon: Settings, iconColor: 'text-[#334155]', roles: ALL_NAV_ROLES, section: 'ACCOUNT' },
];

export const ROUTE_TITLES: Record<string, { title: string; subtitle: string }> = {
  '/dashboard': { title: 'Dashboard', subtitle: 'Role-specific workspace and live operational metrics' },
  '/branches': { title: 'Branch Management', subtitle: 'Create, edit, and manage organization branches' },
  '/branch-admins': { title: 'Branch Admins', subtitle: 'Create and manage Branch Admin accounts across your branches' },
  '/organizations': { title: 'Organization Settings', subtitle: 'Organization profile, working hours, and governance' },
  '/telephony-config': { title: 'Central Telephony Config', subtitle: 'Manage central VoIP / Asterisk / carrier settings' },
  '/audit-logs': { title: 'Audit Logs', subtitle: 'Immutable security and administrative event trail' },
  '/employees': { title: 'Employee Management', subtitle: 'Manage staff directory, roles, and branch/team scope' },
  '/teams': { title: 'Team Management', subtitle: 'Organize teams, leaders, and telecaller pods' },
  '/customers': { title: 'Customers', subtitle: 'Branch-scoped customer profiles and interaction timelines' },
  '/leads': { title: 'Lead Management', subtitle: 'Pipeline tracking, assignment, and conversion status' },
  '/calls': { title: 'Calling Workspace', subtitle: 'Dialpad console, live call controls, and disposition logging' },
  '/call-history': { title: 'Call History', subtitle: 'Call logs, outcomes, durations, and permitted recordings' },
  '/follow-ups': { title: 'Follow-ups', subtitle: 'Interactive Month/Week/Day calendar and callback queue' },
  '/tasks': { title: 'My Tasks', subtitle: 'Assigned operational tasks and status tracking' },
  '/analytics': { title: 'Performance Analytics', subtitle: 'Conversion rates, call volume, and productivity metrics' },
  '/reports': { title: 'Reports & Exports', subtitle: 'Scoped operational reports and CSV/XLSX exports' },
  '/notifications': { title: 'Notifications & Announcements', subtitle: 'Real-time alerts and team updates' },
  '/profile': { title: 'My Profile', subtitle: 'Account identity, department/team scope, and extension' },
  '/settings': { title: 'Account Settings', subtitle: 'Password management and session controls' },
};
