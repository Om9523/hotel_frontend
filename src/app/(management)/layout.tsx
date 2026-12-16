'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  BedDouble,
  Camera,
  Users,
  Clock,
  CalendarCheck,
  CalendarOff,
  IndianRupee,
  ShieldCheck,
  FileText,
  Settings,
  LogOut,
  Menu,
  X,
  Eye,
  Building2,
  WalletCards,
  MapPin,
  Lock,
  Compass,
  MessageSquare,
  Map as MapIcon,
  Briefcase,
  Star,
  ChevronDown,
} from 'lucide-react';
import { useAuth, getHomeRouteForRole } from '@/context/AuthContext';
import { NotificationBell } from '@/components/layout/NotificationBell';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { UserRole } from '@/lib/types';

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: UserRole[];
}

const NAV_ITEMS: NavItem[] = [
  {
    href: '/dashboard',
    label: 'Dashboard',
    icon: LayoutDashboard,
    roles: ['super_admin', 'manager', 'reception'],
  },
  {
    href: '/my-attendance',
    label: 'My Punch In/Out',
    icon: MapPin,
    roles: ['manager', 'reception'],
  },
  {
    href: '/booking',
    label: 'Bookings',
    icon: CalendarCheck,
    roles: ['super_admin', 'manager', 'reception']
  },
  {
    href: '/rooms',
    label: 'Rooms & Map',
    icon: BedDouble,
    roles: ['super_admin', 'manager', 'reception'],
  },
  {
    href: '/reviews',
    label: 'Photo Reviews',
    icon: Camera,
    roles: ['super_admin', 'manager'],
  },
  {
    href: '/employees',
    label: 'Employees',
    icon: Users,
    roles: ['super_admin', 'manager'],
  },
  {
    href: '/shifts',
    label: 'Shifts',
    icon: Clock,
    roles: ['super_admin', 'manager'],
  },
  {
    href: '/attendance',
    label: 'Attendance',
    icon: CalendarCheck,
    roles: ['super_admin', 'manager'],
  },
  {
    href: '/leaves',
    label: 'Leave Requests',
    icon: CalendarOff,
    roles: ['super_admin', 'manager'],
  },
  {
    href: '/salaries',
    label: 'Salary & Slips',
    icon: IndianRupee,
    roles: ['super_admin', 'manager'],
  },
  {
    href: '/users',
    label: 'Manager IDs',
    icon: ShieldCheck,
    roles: ['super_admin'],
  },
  {
    href: '/audit-logs',
    label: 'Audit Log',
    icon: FileText,
    roles: ['super_admin', 'manager'],
  },
  {
    href: '/settings',
    label: 'Settings',
    icon: Settings,
    roles: ['super_admin', 'manager'],
  },
  {
    href: '/vendors',
    label: 'Vendors',
    icon: Building2,
    roles: ['super_admin', 'manager', 'reception']
  },
  {
    href: '/accounting',
    label: 'Accounting',
    icon: WalletCards,
    roles: ['super_admin', 'manager', 'reception'],
  },
];

const TOUR_NAV_ITEMS: NavItem[] = [
  {
    href: '/tour',
    label: 'Tour Dashboard',
    icon: Compass,
    roles: ['super_admin', 'manager', 'sales_agent', 'operations', 'accounts'],
  },
  {
    href: '/tour/inbox',
    label: 'WhatsApp Inbox',
    icon: MessageSquare,
    roles: ['super_admin', 'manager', 'sales_agent'],
  },
  {
    href: '/tour/leads',
    label: 'Leads CRM',
    icon: Users,
    roles: ['super_admin', 'manager', 'sales_agent'],
  },
  {
    href: '/tour/master',
    label: 'Packages & Master',
    icon: MapIcon,
    roles: ['super_admin', 'manager', 'sales_agent', 'operations'],
  },
  {
    href: '/tour/itineraries',
    label: 'Itineraries & Quotes',
    icon: FileText,
    roles: ['super_admin', 'manager', 'sales_agent', 'operations'],
  },
  {
    href: '/tour/bookings',
    label: 'Bookings & Vouchers',
    icon: Briefcase,
    roles: ['super_admin', 'manager', 'sales_agent', 'operations', 'accounts'],
  },
  {
    href: '/tour/accounts',
    label: 'Accounts & GST',
    icon: IndianRupee,
    roles: ['super_admin', 'manager', 'accounts', 'sales_agent'],
  },
  {
    href: '/tour/feedback',
    label: 'Feedback & Offers',
    icon: Star,
    roles: ['super_admin', 'manager', 'sales_agent', 'operations'],
  },
  {
    href: '/tour/settings',
    label: 'Tour Settings',
    icon: Settings,
    roles: ['super_admin', 'manager'],
  },
];

const ROLE_LABELS: Record<UserRole, string> = {
  super_admin: 'Super Admin',
  manager: 'Manager',
  reception: 'Reception',
  housekeeping: 'Housekeeping',
  kitchen: 'Kitchen',
  sales_agent: 'Sales Agent',
  operations: 'Tour Operations',
  accounts: 'Tour Accounts',
};

const MANAGEMENT_SHELL_ROLES: UserRole[] = [
  'super_admin',
  'manager',
  'reception',
  'sales_agent',
  'operations',
  'accounts',
];
const TOUR_ONLY_ROLES: UserRole[] = ['sales_agent', 'operations', 'accounts'];
const DUAL_WORKSPACE_ROLES: UserRole[] = ['super_admin', 'manager'];

export default function ManagementLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, hasPunchedInToday, loading, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [workspaceMode, setWorkspaceMode] = useState<'hotel' | 'tour'>('hotel');

  const isTourRole = Boolean(user && TOUR_ONLY_ROLES.includes(user.role));
  const canSwitchWorkspace = Boolean(user && DUAL_WORKSPACE_ROLES.includes(user.role));
  const needsPunchIn = Boolean(
    user &&
      user.role !== 'super_admin' &&
      !TOUR_ONLY_ROLES.includes(user.role) &&
      !hasPunchedInToday
  );

  useEffect(() => {
    if (!user) return;
    if (isTourRole || pathname.startsWith('/tour')) {
      setWorkspaceMode('tour');
      if (typeof window !== 'undefined') {
        localStorage.setItem('crm_workspace_mode', 'tour');
      }
      return;
    }
    if (canSwitchWorkspace) {
      const saved =
        typeof window !== 'undefined' ? localStorage.getItem('crm_workspace_mode') : null;
      if (pathname !== '/my-attendance' && !pathname.startsWith('/tour')) {
        setWorkspaceMode('hotel');
        if (typeof window !== 'undefined') {
          localStorage.setItem('crm_workspace_mode', 'hotel');
        }
      } else if (saved === 'tour' || saved === 'hotel') {
        setWorkspaceMode(saved);
      }
    } else {
      setWorkspaceMode('hotel');
    }
  }, [user, isTourRole, canSwitchWorkspace, pathname]);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace('/login');
      return;
    }
    if (user.mustChangePassword) {
      router.replace('/change-password');
      return;
    }
    if (!MANAGEMENT_SHELL_ROLES.includes(user.role)) {
      router.replace(getHomeRouteForRole(user.role, hasPunchedInToday));
      return;
    }
    if (isTourRole && !pathname.startsWith('/tour')) {
      router.replace(getHomeRouteForRole(user.role, true));
      return;
    }
    if (needsPunchIn && pathname !== '/my-attendance') {
      router.replace('/my-attendance');
    }
  }, [user, hasPunchedInToday, needsPunchIn, isTourRole, pathname, loading, router]);

  if (loading || !user || !MANAGEMENT_SHELL_ROLES.includes(user.role)) {
    return null;
  }
  if (needsPunchIn && pathname !== '/my-attendance') {
    return null;
  }

  const handleWorkspaceSwitch = (nextMode: 'hotel' | 'tour') => {
    setWorkspaceMode(nextMode);
    if (typeof window !== 'undefined') {
      localStorage.setItem('crm_workspace_mode', nextMode);
    }
    setMobileNavOpen(false);
    router.push(nextMode === 'tour' ? '/tour' : '/dashboard');
  };

  const activeNavList = workspaceMode === 'tour' ? TOUR_NAV_ITEMS : NAV_ITEMS;
  const visibleNav = activeNavList.filter((item) => item.roles.includes(user.role));
  const currentTitle =
    [...visibleNav]
      .sort((a, b) => b.href.length - a.href.length)
      .find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))?.label ||
    (workspaceMode === 'tour' ? 'Sharma Tours & Travels' : 'Operations');

  const sidebarContent = (
    <div className="flex h-full flex-col bg-sidebarBg text-ink border-r border-borderWarm">
      <div className="flex items-center justify-between border-b border-borderWarm px-5 py-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy text-white font-heading text-base font-bold shadow-sm">
            {workspaceMode === 'tour' ? 'S' : 'R'}
          </div>
          <div>
            <p className="font-heading text-[15px] font-bold text-ink leading-tight">
              {workspaceMode === 'tour' ? 'Sharma Tours' : 'hotel'}
            </p>
            <p className="text-[10px] uppercase tracking-[0.14em] text-navy font-semibold">
              {workspaceMode === 'tour' ? 'Tours & Travels' : 'Operations CRM'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="lg:hidden rounded p-1 text-inkMuted hover:bg-mutedSurface"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Hotel <-> Tour Workspace Switcher Dropdown for Super Admin & Manager */}
      {canSwitchWorkspace && (
        <div className="border-b border-borderWarm px-3 py-3">
          <label
            htmlFor="workspace-switcher"
            className="mb-1 block px-1 text-[10px] font-semibold uppercase tracking-wider text-inkMuted"
          >
            Workspace Module
          </label>
          <div className="relative">
            <select
              id="workspace-switcher"
              value={workspaceMode}
              onChange={(e) => handleWorkspaceSwitch(e.target.value as 'hotel' | 'tour')}
              disabled={needsPunchIn}
              className="w-full appearance-none rounded-lg border border-borderWarm bg-canvas py-2 pl-3 pr-8 text-xs font-semibold text-ink focus:border-navy focus:outline-none disabled:opacity-60"
            >
              <option value="hotel">Hotel Operations</option>
              <option value="tour">Tour &amp; Travels (Sharma Tours)</option>
            </select>
            <ChevronDown className="pointer-events-none absolute right-2.5 top-2.5 h-3.5 w-3.5 text-inkMuted" />
          </div>
        </div>
      )}

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {visibleNav.map((item) => {
          const active =
            item.href === '/tour'
              ? pathname === '/tour'
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
          const locked = needsPunchIn && item.href !== '/my-attendance';
          const Icon = item.icon;
          if (locked) {
            return (
              <div
                key={item.href}
                title="Punch in first to unlock"
                className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-inkMuted/50 cursor-not-allowed select-none"
              >
                <Icon className="h-4 w-4 shrink-0 opacity-50" />
                <span>{item.label}</span>
                <Lock className="ml-auto h-3.5 w-3.5 opacity-60" />
              </div>
            );
          }
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileNavOpen(false)}
              className={`group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-all duration-200 ${active
                ? 'bg-navy text-white font-semibold shadow-card'
                : 'text-inkMuted hover:bg-navy-soft hover:text-navy font-medium'
                }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 ${active ? 'text-white' : 'text-navy-secondary group-hover:text-navy'
                  }`}
              />
              <span>{item.label}</span>
              {active && (
                <span className="ml-auto h-1.5 w-1.5 rounded-full bg-brass" />
              )}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-borderWarm p-3.5 space-y-2.5">
        <div className="rounded-lg border border-borderWarm bg-canvas px-3 py-2.5">
          <p className="truncate text-sm font-semibold text-ink">{user.name}</p>
          <div className="mt-1 flex items-center justify-between text-xs text-inkMuted">
            <span>{ROLE_LABELS[user.role]}</span>
            <span className="font-mono text-[11px] font-semibold text-navy">
              {user.employeeCode}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={logout}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-borderWarm bg-surface px-3 py-2 text-xs font-medium text-inkMuted hover:bg-mutedSurface hover:text-ink transition duration-200"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-canvas text-ink">
      {/* Fixed Left Sidebar (Desktop) */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-60">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-50 w-64 max-w-[80vw] h-full">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col lg:pl-60 min-w-0">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-borderWarm bg-surface/95 backdrop-blur-sm px-4 sm:px-6 no-print">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open menu"
              className="rounded-lg border border-borderWarm p-1.5 text-ink lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="font-heading text-[22px] sm:text-[24px] font-bold tracking-tight text-ink">
              {currentTitle}
            </h1>
            {user.role === 'super_admin' && (
              <span className="hidden sm:inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
                <Eye className="h-3.5 w-3.5" />
                Read-Only Oversight
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <span className="hidden md:inline rounded-lg border border-borderWarm bg-canvas px-3 py-1.5 text-xs font-medium text-inkMuted">
              {new Date().toLocaleDateString('en-IN', {
                weekday: 'short',
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })}
            </span>
            <ThemeToggle />
            <NotificationBell />
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {needsPunchIn && (
            <div className="mb-4 flex items-center gap-2.5 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
              <Lock className="h-4 w-4 shrink-0 text-amber-700" />
              <span>
                Attendance Punch-In Required: Take your selfie photo below (GPS location captures automatically) and punch in to unlock the Dashboard and all hotel modules.
              </span>
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
