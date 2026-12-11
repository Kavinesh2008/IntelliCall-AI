import type { LucideIcon } from 'lucide-react';
import {
  CalendarClock,
  FileSpreadsheet,
  GitBranch,
  History,
  LayoutDashboard,
  MapPin,
  PhoneCall,
  Settings,
  UserCheck,
  UserCircle,
  Users,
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

const BRANCH_OPS_ROLES: UserRole[] = [
  ROLES.BRANCH_ADMIN,
  ROLES.BRANCH_MANAGER,
  ROLES.TEAM_LEADER,
  ROLES.TELECALLER,
  ROLES.EMPLOYEE,
];
const ALL_NAV_ROLES: UserRole[] = [ROLES.SUPER_ADMIN, ...BRANCH_OPS_ROLES];

export const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, iconColor: 'text-[#3B6FF5]', roles: ALL_NAV_ROLES, section: 'CORE' },

  // Super Admin Organization
  { label: 'Branch Management', path: '/branches', icon: MapPin, iconColor: 'text-[#0891B2]', roles: [ROLES.SUPER_ADMIN], section: 'ADMINISTRATION' },
  { label: 'Branch Admins', path: '/branch-admins', icon: UserCheck, iconColor: 'text-[#3B6FF5]', roles: [ROLES.SUPER_ADMIN], section: 'ADMINISTRATION' },

  // Branch Operations
  { label: 'Leads', path: '/leads', icon: GitBranch, iconColor: 'text-[#7C6FF6]', roles: BRANCH_OPS_ROLES, section: 'OPERATIONS' },
  { label: 'Customers', path: '/customers', icon: Users, iconColor: 'text-[#10B981]', roles: BRANCH_OPS_ROLES, section: 'OPERATIONS' },
  { label: 'Follow-ups', path: '/follow-ups', icon: CalendarClock, iconColor: 'text-[#F59E0B]', roles: BRANCH_OPS_ROLES, section: 'OPERATIONS' },
  { label: 'Calling Workspace', path: '/calls', icon: PhoneCall, iconColor: 'text-[#0891B2]', roles: BRANCH_OPS_ROLES, section: 'OPERATIONS' },
  { label: 'Call History', path: '/call-history', icon: History, iconColor: 'text-[#3B6FF5]', roles: BRANCH_OPS_ROLES, section: 'OPERATIONS' },
  { label: 'Reports', path: '/reports', icon: FileSpreadsheet, iconColor: 'text-[#3B6FF5]', roles: BRANCH_OPS_ROLES, section: 'OPERATIONS' },

  // Account
  { label: 'Profile', path: '/profile', icon: UserCircle, iconColor: 'text-[#3B6FF5]', roles: ALL_NAV_ROLES, section: 'ACCOUNT' },
  { label: 'Settings', path: '/settings', icon: Settings, iconColor: 'text-[#334155]', roles: ALL_NAV_ROLES, section: 'ACCOUNT' },
];

export const ROUTE_TITLES: Record<string, { title: string; subtitle: string }> = {
  '/dashboard': { title: 'Dashboard', subtitle: 'Operational snapshot scoped to your role' },
  '/branches': { title: 'Branch Management', subtitle: 'Create, edit, and manage organization branches' },
  '/branch-admins': { title: 'Branch Admins', subtitle: 'Create and manage Branch Admin accounts across your branches' },
  '/customers': { title: 'Customers', subtitle: 'Branch-scoped customer profiles and interaction timelines' },
  '/leads': { title: 'Leads', subtitle: 'Branch lead pipeline and conversion tracking' },
  '/calls': { title: 'Calling Workspace', subtitle: 'Branch call console and disposition logging' },
  '/call-history': { title: 'Call History', subtitle: 'Monitor branch call outcomes and durations' },
  '/follow-ups': { title: 'Follow-ups', subtitle: 'Interactive Month/Week/Day calendar and callback queue' },
  '/reports': { title: 'Reports', subtitle: 'Branch-scoped conversion metrics and exports' },
  '/notifications': { title: 'Notifications', subtitle: 'Real-time alerts for your account' },
  '/profile': { title: 'Profile', subtitle: 'Account identity, username, and assigned scope' },
  '/settings': { title: 'Account Settings', subtitle: 'Password management and session controls' },
};
