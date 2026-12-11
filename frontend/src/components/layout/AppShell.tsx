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
  Settings,
  UserCircle,
  X,
} from 'lucide-react';
import { isMockDataMode } from '../../config/env';
import { ROLES } from '../../constants/enums';
import { NAV_ITEMS, ROUTE_TITLES } from '../../constants/navigation';
import { hasPermission } from '../../constants/permissions';
import { useAuth } from '../../contexts/AuthContext';
import { useSocket } from '../../contexts/SocketContext';
import { useToast } from '../../contexts/ToastContext';
import { notificationService } from '../../services/notifications/notificationService';
import { organizationService } from '../../services/organizations/organizationService';
import { Badge } from '../common/Badge';
import { BrandLogo } from '../common/BrandLogo';
import { PageTransition } from '../common/MotionPrimitives';
import { cn } from '../../utils/cn';
import { formatRoleDisplayName } from '../../utils/format';

const SECTION_LABELS: Record<string, string> = {
  CORE: 'Overview',
  OPERATIONS: 'Branch Operations',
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

  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('intellicall_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [orgName, setOrgName] = useState<string>('IntelliCall Workspace');
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});

  const toggleSidebar = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('intellicall_sidebar_collapsed', String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const formatRoleLabel = (role?: string) => formatRoleDisplayName(role);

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
    if (item.permission && !hasPermission(user, item.permission)) {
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

  const SidebarContent = (
    <div className="neu-surface flex h-full flex-col rounded-r-3xl border-r border-white/60 text-[#0F172A]">
      <div
        className={cn(
          'flex h-16 items-center border-b border-white/60/15 px-3',
          collapsed ? 'justify-center' : 'justify-between px-4'
        )}
      >
        {!collapsed && (
          <Link to="/dashboard" className="min-w-0">
            <BrandLogo tone="dark" />
          </Link>
        )}
        <button
          type="button"
          onClick={toggleSidebar}
          className="neu-elevated hidden h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#1E293B] transition hover:text-[#3B6FF5] lg:inline-flex"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="neu-elevated rounded-full p-1.5 text-[#334155] lg:hidden"
          aria-label="Close navigation drawer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {!collapsed && (
        <div className="neu-dock mx-3 mt-4 rounded-2xl p-3.5 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#3B6FF5] to-[#22D3EE] font-display text-sm font-extrabold text-white cyan-glow-ring">
              {user?.fullName?.slice(0, 2).toUpperCase() || 'IC'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-white">{user?.fullName}</p>
              <p className="truncate text-xs font-medium text-[#CBD5E1]">{formatRoleLabel(user?.role)}</p>
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/10 pt-2.5 text-xs">
            <span className="truncate font-medium text-[#CBD5E1]">
              {user?.organizationId ? user.organizationName || orgName : 'Unassigned Org'}
            </span>
            {user?.branchId && (
              <span className="shrink-0 rounded-full bg-[#3B6FF5]/35 px-2.5 py-0.5 text-[11px] font-bold text-[#7DD3FC]">
                {user.branchCode || user.branchName || 'Branch'}
              </span>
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
                  className="mb-1.5 flex w-full items-center justify-between px-3 text-xs font-bold uppercase tracking-[0.12em] text-[#1E293B] hover:text-[#0F172A]"
                >
                  <span>{SECTION_LABELS[sec]}</span>
                  {isSecCollapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                </button>
              )}
              {(!isSecCollapsed || collapsed) && (
                <div className="space-y-1.5">
                  {items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.path}
                        to={item.path}
                        title={collapsed ? item.label : undefined}
                        className={({ isActive }) =>
                          cn(
                            'flex items-center gap-3 rounded-full px-4 py-2.5 text-[15px] font-semibold transition-all',
                            isActive
                              ? 'bg-gradient-to-r from-[#3B6FF5] to-[#2563EB] text-white shadow-[0_8px_20px_rgba(59,111,245,0.35)]'
                              : 'text-[#1E293B] hover:bg-white/45 hover:text-[#0F172A]',
                            collapsed && 'justify-center px-2'
                          )
                        }
                      >
                        {({ isActive }) => (
                          <>
                            <Icon className={cn('h-4.5 w-4.5 shrink-0', isActive ? 'text-white' : 'text-[#3B6FF5]')} />
                            {!collapsed && <span className="truncate">{item.label}</span>}
                            {!collapsed && item.path === '/notifications' && unreadCount > 0 && (
                              <span
                                className={cn(
                                  'ml-auto rounded-full px-2 py-0.5 text-[11px] font-bold',
                                  isActive ? 'bg-white text-[#3B6FF5]' : 'bg-[#1F2A37] text-[#22D3EE]'
                                )}
                              >
                                {unreadCount}
                              </span>
                            )}
                          </>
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

      <div className="border-t border-[#526478]/15 p-3">
        <div
          className={cn(
            'neu-dock flex items-center gap-2.5 rounded-2xl p-3 text-white',
            collapsed && 'justify-center'
          )}
        >
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-white">{user?.email}</p>
              <p className="truncate text-xs font-medium text-[#CBD5E1]">
                {user?.branchName || 'Organization Scope'}
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F43F5E]/20 text-[#FDA4AF] transition hover:bg-[#F43F5E] hover:text-white"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-transparent text-[#182433]">
      <aside className={cn('hidden shrink-0 transition-all duration-200 lg:block', collapsed ? 'w-[80px]' : 'w-72')}>
        <div className="sticky top-0 h-screen p-2 pr-0">{SidebarContent}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-72 p-2">{SidebarContent}</div>
          <div className="flex-1 bg-[#182433]/35 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-white/40 bg-[#AFC0D0]/85 px-4 py-3 backdrop-blur-xl sm:px-7">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="neu-elevated rounded-full p-2 text-[#0F172A] lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={toggleSidebar}
              className="neu-elevated hidden h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#0F172A] transition hover:text-[#3B6FF5] lg:inline-flex"
              aria-label={collapsed ? 'Open sidebar' : 'Close sidebar'}
              title={collapsed ? 'Open sidebar' : 'Close sidebar'}
            >
              {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#334155]">
                <span>Workspace</span>
                <ChevronRight className="h-3.5 w-3.5" />
                <span className="truncate font-bold text-[#2563EB]">{pageMeta.title}</span>
              </div>
              <h1 className="truncate font-display text-xl font-extrabold text-[#0F172A] sm:text-2xl">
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

            <Link
              to="/notifications"
              className="neu-dock relative flex h-10 w-10 items-center justify-center rounded-full text-[#22D3EE] transition hover:brightness-110"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#3B6FF5] px-1 text-[10px] font-bold text-white shadow">
                  {unreadCount}
                </span>
              )}
            </Link>

            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((p) => !p)}
                className="neu-elevated flex h-10 items-center gap-2 rounded-full px-2.5 text-sm font-bold text-[#182433]"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-[#3B6FF5] to-[#22D3EE] text-xs font-bold text-white">
                  {user?.fullName?.slice(0, 2).toUpperCase() || 'U'}
                </span>
                <span className="hidden max-w-[110px] truncate sm:inline">{user?.fullName}</span>
              </button>

              {profileOpen && (
                <div className="neu-surface absolute right-0 mt-2 w-56 rounded-2xl p-2.5">
                  <div className="border-b border-[#526478]/15 px-3 py-2">
                    <p className="truncate text-sm font-bold text-[#182433]">{user?.fullName}</p>
                    <p className="truncate text-xs text-[#526478]">{formatRoleLabel(user?.role)}</p>
                  </div>
                  <Link
                    to="/profile"
                    className="mt-1 flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-[#182433] hover:bg-white/60"
                  >
                    <UserCircle className="h-4 w-4 text-[#3B6FF5]" /> My Profile
                  </Link>
                  <Link
                    to="/settings"
                    className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-[#182433] hover:bg-white/60"
                  >
                    <Settings className="h-4 w-4 text-[#526478]" /> Account Settings
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-semibold text-[#E11D48] hover:bg-[#F43F5E]/10"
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
                <span className="flex h-11 w-11 animate-pulse items-center justify-center rounded-full bg-[#1F2A37] text-[#22D3EE] cyan-glow-ring">
                  <PhoneCall className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#22D3EE]">
                    Incoming {incomingCall.callCategory === 'INTERNAL_WEBRTC' ? 'Internal Extension Call' : 'Customer Call'}
                  </p>
                  <p className="text-base font-bold text-white">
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
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#10B981] px-4 py-2 text-sm font-bold text-white shadow"
                >
                  <PhoneCall className="h-4 w-4" /> Answer
                </button>
                <button
                  type="button"
                  onClick={rejectIncomingCall}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#F43F5E] px-4 py-2 text-sm font-bold text-white shadow"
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
