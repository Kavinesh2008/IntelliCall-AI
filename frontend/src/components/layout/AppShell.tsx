import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  ChevronDown,
  ChevronRight,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  PhoneCall,
  PhoneOff,
  Radio,
  Search,
  Settings,
  UserCircle,
  X,
} from 'lucide-react';
import { isMockDataMode } from '../../config/env';
import { ROLES } from '../../constants/enums';
import { NAV_ITEMS, ROUTE_TITLES } from '../../constants/navigation';
import { useAuth } from '../../contexts/AuthContext';
import { useSocket } from '../../contexts/SocketContext';
import { useToast } from '../../contexts/ToastContext';
import { notificationService } from '../../services/notifications/notificationService';
import { organizationService } from '../../services/organizations/organizationService';
import { Badge } from '../common/Badge';
import { BrandLogo } from '../common/BrandLogo';
import { PageTransition } from '../common/MotionPrimitives';
import { cn } from '../../utils/cn';

const SECTION_LABELS: Record<string, string> = {
  CORE: 'Overview',
  OPERATIONS: 'Telecalling & CRM',
  INTELLIGENCE: 'Reports',
  ADMINISTRATION: 'Organization',
  ACCOUNT: 'Account',
};

export const AppShell: React.FC = () => {
  const { user, logout } = useAuth();
  const { connected: wsConnected, incomingCall, acceptIncomingCall, rejectIncomingCall, subscribe } =
    useSocket();
  const { showToast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [orgName, setOrgName] = useState<string>('IntelliCall Workspace');
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [quickJump, setQuickJump] = useState('');
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});

  const formatRoleLabel = (role?: string) =>
    role
      ? role
          .toLowerCase()
          .split('_')
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
          .join(' ')
      : '';

  useEffect(() => {
    setMobileOpen(false);
    setProfileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    let active = true;
    const loadShellMeta = async () => {
      if (!user?.organizationId) return;
      try {
        const count = await notificationService.getUnreadCount();
        if (active) setUnreadCount(count);
        if (user.role === ROLES.SUPER_ADMIN) {
          const org = await organizationService.getCurrent();
          if (active && org?.name) setOrgName(org.name);
        }
      } catch {
        // Non-blocking shell metadata fetch
      }
    };
    void loadShellMeta();
    const unsubscribe = subscribe('notification:new', () => {
      setUnreadCount((c) => c + 1);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [user?.organizationId, user?.role, location.pathname, subscribe]);

  const permittedNav = NAV_ITEMS.filter((item) => {
    if (!user || !item.roles.includes(user.role)) return false;
    if (item.path === '/calls' && user.role === ROLES.EMPLOYEE && !user.canMakeCalls) {
      return false;
    }
    return true;
  });
  const sections = ['CORE', 'OPERATIONS', 'INTELLIGENCE', 'ADMINISTRATION', 'ACCOUNT'] as const;
  const pageMeta = ROUTE_TITLES[location.pathname] || {
    title: 'IntelliCall AI',
    subtitle: 'Enterprise Telecalling ERP & CRM',
  };

  const handleLogout = async () => {
    await logout();
    showToast({ title: 'Signed out', description: 'Your session has been revoked.', variant: 'info' });
    navigate('/login');
  };

  const handleQuickJump = (e: React.FormEvent) => {
    e.preventDefault();
    const term = quickJump.trim().toLowerCase();
    if (!term) return;
    const match = permittedNav.find((n) => n.label.toLowerCase().includes(term));
    if (match) {
      navigate(match.path);
      setQuickJump('');
    } else if (user?.role !== ROLES.EMPLOYEE && user?.role !== ROLES.SUPER_ADMIN) {
      navigate(`/leads?search=${encodeURIComponent(quickJump.trim())}`);
      setQuickJump('');
    }
  };

  const SidebarContent = (
    <div className="flex h-full flex-col border-r border-[#A9B7CA]/15 bg-[#0D1627] text-[#F4F7FC]">
      <div className="flex h-16 items-center justify-between border-b border-[#A9B7CA]/15 px-4">
        <Link to="/dashboard" className="min-w-0">
          <BrandLogo compact={collapsed} />
        </Link>
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="hidden rounded-xl bg-white/[0.06] p-1.5 text-[#A9B7CA] transition hover:bg-white/[0.12] hover:text-[#F4F7FC] lg:block"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-xl bg-white/[0.06] p-1.5 text-[#A9B7CA] hover:bg-white/[0.12] lg:hidden"
          aria-label="Close navigation drawer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {!collapsed && (
        <div className="mx-3 mt-4 rounded-2xl border border-[#9275F5]/25 bg-gradient-to-br from-[#172840] to-[#111D30] p-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#9275F5] to-[#23C6B7] font-display text-sm font-extrabold text-white shadow-md">
              {user?.fullName?.slice(0, 2).toUpperCase() || 'IC'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-[#F4F7FC]">{user?.fullName}</p>
              <p className="truncate text-xs text-[#A9B7CA]">{formatRoleLabel(user?.role)}</p>
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#A9B7CA]/15 pt-2.5 text-xs">
            <span className="truncate font-medium text-[#A9B7CA]">
              {user?.organizationId ? user.organizationName || orgName : 'Unassigned Org'}
            </span>
            {user?.branchId && (
              <Badge variant="sky">{user.branchCode || user.branchName || 'Branch'}</Badge>
            )}
          </div>
        </div>
      )}

      <nav className="flex-1 space-y-4 overflow-y-auto px-3 py-4">
        {sections.map((sec) => {
          const items = permittedNav.filter((item) => item.section === sec);
          if (items.length === 0) return null;
          const isSecCollapsed = Boolean(collapsedSections[sec]);
          return (
            <div key={sec}>
              {!collapsed && (
                <button
                  type="button"
                  onClick={() => setCollapsedSections((prev) => ({ ...prev, [sec]: !prev[sec] }))}
                  className="mb-1.5 flex w-full items-center justify-between px-3 text-[11px] font-bold uppercase tracking-[0.12em] text-[#A9B7CA]/75 hover:text-[#F4F7FC]"
                >
                  <span>{SECTION_LABELS[sec]}</span>
                  {isSecCollapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                </button>
              )}
              {(!isSecCollapsed || collapsed) && (
                <div className="space-y-1">
                  {items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.path}
                        to={item.path}
                        title={collapsed ? item.label : undefined}
                        className={({ isActive }) =>
                          cn(
                            'flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-[15px] font-medium transition-all',
                            isActive
                              ? 'border border-[#9275F5]/45 bg-gradient-to-r from-[#9275F5]/20 via-[#38BDF8]/15 to-[#23C6B7]/15 text-[#F4F7FC] shadow-[0_6px_22px_rgba(146,117,245,0.2)]'
                              : 'border border-transparent text-[#A9B7CA] hover:bg-white/[0.05] hover:text-[#F4F7FC]',
                            collapsed && 'justify-center px-2'
                          )
                        }
                      >
                        <Icon className={cn('h-4.5 w-4.5 shrink-0', item.iconColor)} />
                        {!collapsed && <span className="truncate">{item.label}</span>}
                        {!collapsed && item.path === '/notifications' && unreadCount > 0 && (
                          <span className="ml-auto rounded-full bg-gradient-to-r from-[#9275F5] to-[#23C6B7] px-2 py-0.5 text-[11px] font-bold text-white">
                            {unreadCount}
                          </span>
                        )}
                      </NavLink>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <div className="border-t border-[#A9B7CA]/15 p-3">
        <div
          className={cn(
            'flex items-center gap-2.5 rounded-2xl border border-[#A9B7CA]/15 bg-[#111D30] p-3',
            collapsed && 'justify-center'
          )}
        >
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-[#F4F7FC]">{user?.email}</p>
              <p className="truncate text-[11px] text-[#A9B7CA]">
                {user?.branchName || 'Organization Scope'}
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F16D7A]/15 text-[#F16D7A] transition hover:bg-[#F16D7A]/25"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#0B1220] text-[#F4F7FC]">
      <aside className={cn('hidden shrink-0 transition-all duration-200 lg:block', collapsed ? 'w-[80px]' : 'w-72')}>
        <div className="sticky top-0 h-screen">{SidebarContent}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-72">{SidebarContent}</div>
          <div className="flex-1 bg-black/70 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-[#A9B7CA]/15 bg-[#0B1220]/85 px-4 py-3 backdrop-blur-xl sm:px-7">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="neu-elevated rounded-xl p-2 text-[#F4F7FC] lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#A9B7CA]">
                <span>Workspace</span>
                <ChevronRight className="h-3.5 w-3.5" />
                <span className="truncate font-semibold text-[#38BDF8]">{pageMeta.title}</span>
              </div>
              <h1 className="truncate font-display text-xl font-extrabold text-[#F4F7FC] sm:text-2xl">
                {pageMeta.title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            {isMockDataMode() && <Badge variant="amber">DEMO MODE</Badge>}
            {!isMockDataMode() && (
              <Badge variant={wsConnected ? 'emerald' : 'neutral'}>
                <Radio className="mr-1 h-3 w-3" />
                {wsConnected ? 'Live' : 'Offline'}
              </Badge>
            )}
            {user?.extensionNumber && <Badge variant="sky">Ext {user.extensionNumber}</Badge>}

            <form onSubmit={handleQuickJump} className="hidden md:block">
              <div className="relative flex items-center">
                <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#A9B7CA]" />
                <input
                  value={quickJump}
                  onChange={(e) => setQuickJump(e.target.value)}
                  placeholder="Search module or lead..."
                  className="neu-inset h-10 w-56 rounded-full pl-10 pr-4 text-sm text-[#F4F7FC] placeholder:text-[#A9B7CA]/60 focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/35 lg:w-64"
                />
              </div>
            </form>

            <Link
              to="/notifications"
              className="neu-elevated relative flex h-10 w-10 items-center justify-center rounded-full text-[#A9B7CA] hover:text-[#F4F7FC]"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#F16D7A] px-1 text-[10px] font-bold text-white shadow">
                  {unreadCount}
                </span>
              )}
            </Link>

            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((p) => !p)}
                className="neu-elevated flex h-10 items-center gap-2 rounded-full px-2.5 text-sm font-semibold text-[#F4F7FC]"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-[#9275F5] to-[#23C6B7] text-xs font-bold text-white">
                  {user?.fullName?.slice(0, 2).toUpperCase() || 'U'}
                </span>
                <span className="hidden max-w-[110px] truncate sm:inline">{user?.fullName}</span>
              </button>

              {profileOpen && (
                <div className="neu-surface absolute right-0 mt-2 w-56 rounded-2xl p-2.5">
                  <div className="border-b border-[#A9B7CA]/15 px-3 py-2">
                    <p className="truncate text-sm font-bold text-[#F4F7FC]">{user?.fullName}</p>
                    <p className="truncate text-xs text-[#A9B7CA]">{formatRoleLabel(user?.role)}</p>
                  </div>
                  <Link
                    to="/profile"
                    className="mt-1 flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-[#F4F7FC] hover:bg-white/[0.06]"
                  >
                    <UserCircle className="h-4 w-4 text-[#38BDF8]" /> Profile
                  </Link>
                  <Link
                    to="/settings"
                    className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-[#F4F7FC] hover:bg-white/[0.06]"
                  >
                    <Settings className="h-4 w-4 text-[#9275F5]" /> Settings
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-semibold text-[#F16D7A] hover:bg-[#F16D7A]/15"
                  >
                    <LogOut className="h-4 w-4" /> Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-7">
          {incomingCall && (
            <div className="neu-banner mb-5 flex flex-wrap items-center justify-between gap-3 rounded-3xl px-5 py-4 text-white">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 animate-pulse items-center justify-center rounded-2xl bg-[#23C6B7]/25 text-[#23C6B7]">
                  <PhoneCall className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#38BDF8]">
                    Incoming {incomingCall.callCategory === 'INTERNAL_WEBRTC' ? 'Internal Extension Call' : 'Customer Call'}
                  </p>
                  <p className="text-base font-bold text-[#F4F7FC]">
                    {incomingCall.fromName || incomingCall.customerName || 'Caller'}{' '}
                    {incomingCall.fromExtension ? `(Ext ${incomingCall.fromExtension})` : incomingCall.customerNumber || ''}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={async () => {
                    await acceptIncomingCall();
                    navigate('/calls');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#35C98A] px-4 py-2 text-sm font-bold text-[#061811] shadow"
                >
                  <PhoneCall className="h-4 w-4" /> Answer
                </button>
                <button
                  type="button"
                  onClick={rejectIncomingCall}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#F16D7A] px-4 py-2 text-sm font-bold text-white shadow"
                >
                  <PhoneOff className="h-4 w-4" /> Dismiss
                </button>
              </div>
            </div>
          )}
          <PageTransition key={location.pathname}>
            <Outlet />
          </PageTransition>
        </main>
      </div>
    </div>
  );
};
