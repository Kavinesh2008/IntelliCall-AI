import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  ChevronRight,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  UserCircle,
  X,
} from 'lucide-react';
import { isMockDataMode } from '../../config/env';
import { ROLES } from '../../constants/enums';
import { NAV_ITEMS, ROUTE_TITLES } from '../../constants/navigation';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { notificationService } from '../../services/notifications/notificationService';
import { organizationService } from '../../services/organizations/organizationService';
import { Badge } from '../common/Badge';
import { BrandLogo } from '../common/BrandLogo';
import { cn } from '../../utils/cn';

const SECTION_LABELS: Record<string, string> = {
  CORE: 'Overview',
  OPERATIONS: 'Telecalling & CRM',
  INTELLIGENCE: 'AI & Analytics',
  ADMINISTRATION: 'Organization',
  ACCOUNT: 'Preferences',
};

export const AppShell: React.FC = () => {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [orgName, setOrgName] = useState<string>('IntelliCall Workspace');
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [quickJump, setQuickJump] = useState('');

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
    return () => {
      active = false;
    };
  }, [user?.organizationId, user?.role, location.pathname]);

  const permittedNav = NAV_ITEMS.filter((item) => user && item.roles.includes(user.role));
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
    } else if (user?.role !== ROLES.EMPLOYEE) {
      navigate(`/leads?search=${encodeURIComponent(quickJump.trim())}`);
      setQuickJump('');
    }
  };

  const SidebarContent = (
    <div className="flex h-full flex-col bg-[#0B100E] border-r border-white/[0.08]">
      <div className="flex h-16 items-center justify-between border-b border-white/[0.08] px-4">
        <Link to="/dashboard" className="min-w-0">
          <BrandLogo compact={collapsed} />
        </Link>
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="hidden rounded-lg p-1.5 text-[#9BAAA2] hover:bg-white/5 hover:text-[#F5F8F6] lg:block"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1.5 text-[#9BAAA2] hover:bg-white/5 lg:hidden"
          aria-label="Close navigation drawer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {!collapsed && (
        <div className="mx-3 mt-3 rounded-xl border border-white/[0.08] bg-[#101714] px-3 py-2.5">
          <p className="truncate text-xs font-semibold text-[#F5F8F6]">
            {user?.organizationId ? orgName : 'Unassigned Organization'}
          </p>
          <div className="mt-1 flex items-center justify-between gap-2">
            <span className="truncate text-[11px] text-[#9BAAA2]">
              {user?.branchId ? `Branch: ${user.branchId.slice(-6).toUpperCase()}` : 'Org Scope'}
            </span>
            <Badge variant="emerald">{user?.role.replace('_', ' ')}</Badge>
          </div>
        </div>
      )}

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {sections.map((sec) => {
          const items = permittedNav.filter((item) => item.section === sec);
          if (items.length === 0) return null;
          return (
            <div key={sec}>
              {!collapsed && (
                <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#9BAAA2]/70">
                  {SECTION_LABELS[sec]}
                </p>
              )}
              <div className="space-y-0.5">
                {items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      title={collapsed ? item.label : undefined}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium transition-all',
                          isActive
                            ? 'bg-[#00C878]/15 text-[#20E58B] border border-[#00C878]/30 shadow-[0_0_20px_rgba(0,200,120,0.12)]'
                            : 'text-[#9BAAA2] border border-transparent hover:bg-white/[0.04] hover:text-[#F5F8F6]',
                          collapsed && 'justify-center px-2'
                        )
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                      {!collapsed && item.path === '/notifications' && unreadCount > 0 && (
                        <span className="ml-auto rounded-full bg-[#20E58B] px-1.5 py-0.5 text-[10px] font-bold text-[#04120B]">
                          {unreadCount}
                        </span>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Bottom Profile Summary */}
      <div className="border-t border-white/[0.08] p-3">
        <div className={cn('flex items-center gap-2.5 rounded-xl bg-[#101714] p-2.5', collapsed && 'justify-center')}>
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#00C878]/20 text-xs font-bold text-[#20E58B]">
            {user?.fullName?.slice(0, 2).toUpperCase() || 'IC'}
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-[#F5F8F6]">{user?.fullName}</p>
              <p className="truncate text-[11px] text-[#9BAAA2]">{user?.email}</p>
            </div>
          )}
          {!collapsed && (
            <button
              type="button"
              onClick={handleLogout}
              title="Sign out"
              className="rounded-lg p-1.5 text-[#9BAAA2] hover:bg-white/5 hover:text-rose-300"
            >
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#050807] text-[#F5F8F6]">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden shrink-0 transition-all duration-200 lg:block',
          collapsed ? 'w-[74px]' : 'w-64'
        )}
      >
        <div className="sticky top-0 h-screen">{SidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-72">{SidebarContent}</div>
          <div
            className="flex-1 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-white/[0.08] bg-[#050807]/85 px-4 backdrop-blur-xl sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-[#9BAAA2] hover:bg-white/5 hover:text-[#F5F8F6] lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] text-[#9BAAA2]">
                <span>Workspace</span>
                <ChevronRight className="h-3 w-3" />
                <span className="truncate text-[#20E58B]">{pageMeta.title}</span>
              </div>
              <h1 className="truncate font-display text-sm font-bold text-[#F5F8F6] sm:text-base">
                {pageMeta.title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            {isMockDataMode() && <Badge variant="amber">DEMO MODE</Badge>}

            <form onSubmit={handleQuickJump} className="hidden md:block">
              <div className="relative flex items-center">
                <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#9BAAA2]" />
                <input
                  value={quickJump}
                  onChange={(e) => setQuickJump(e.target.value)}
                  placeholder="Jump to module or lead..."
                  className="h-9 w-52 rounded-xl border border-white/10 bg-[#0B100E] pl-9 pr-3 text-xs text-[#F5F8F6] placeholder:text-[#9BAAA2]/60 focus:border-[#00C878] focus:outline-none lg:w-64"
                />
              </div>
            </form>

            <Link
              to="/notifications"
              className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-[#0B100E] text-[#9BAAA2] hover:border-white/20 hover:text-[#F5F8F6]"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#20E58B] px-1 text-[10px] font-bold text-[#04120B]">
                  {unreadCount}
                </span>
              )}
            </Link>

            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((p) => !p)}
                className="flex h-9 items-center gap-2 rounded-xl border border-white/10 bg-[#0B100E] px-2.5 text-xs hover:border-white/20"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#00C878]/20 text-[10px] font-bold text-[#20E58B]">
                  {user?.fullName?.slice(0, 2).toUpperCase() || 'U'}
                </span>
                <span className="hidden max-w-[110px] truncate font-medium sm:inline">
                  {user?.fullName}
                </span>
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-52 rounded-2xl border border-white/10 bg-[#101714] p-2 shadow-2xl">
                  <div className="border-b border-white/[0.08] px-3 py-2">
                    <p className="truncate text-xs font-semibold text-[#F5F8F6]">{user?.fullName}</p>
                    <p className="truncate text-[11px] text-[#9BAAA2]">{user?.role}</p>
                  </div>
                  <Link
                    to="/profile"
                    className="mt-1 flex items-center gap-2 rounded-xl px-3 py-2 text-xs text-[#9BAAA2] hover:bg-white/5 hover:text-[#F5F8F6]"
                  >
                    <UserCircle className="h-3.5 w-3.5" /> Profile
                  </Link>
                  <Link
                    to="/settings"
                    className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs text-[#9BAAA2] hover:bg-white/5 hover:text-[#F5F8F6]"
                  >
                    <Settings className="h-3.5 w-3.5" /> Settings
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs text-rose-300 hover:bg-rose-500/10"
                  >
                    <LogOut className="h-3.5 w-3.5" /> Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
