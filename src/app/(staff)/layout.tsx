'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Brush, Clock, CalendarOff, User, Lock } from 'lucide-react';
import { useAuth, getHomeRouteForRole } from '@/context/AuthContext';
import { NotificationBell } from '@/components/layout/NotificationBell';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { STAFF_TEXT } from '@/lib/i18n';

export default function StaffLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, employee, hasPunchedInToday, loading, lang, setLang } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const t = STAFF_TEXT[lang];

  const needsPunchIn = Boolean(user && !hasPunchedInToday);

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
    if (!['housekeeping', 'kitchen'].includes(user.role)) {
      router.replace(getHomeRouteForRole(user.role, hasPunchedInToday));
      return;
    }
    if (needsPunchIn && !['/punch', '/profile'].includes(pathname)) {
      router.replace('/punch');
      return;
    }
    if (user.role === 'kitchen' && pathname.startsWith('/tasks')) {
      router.replace('/punch');
    }
  }, [user, hasPunchedInToday, needsPunchIn, loading, pathname, router]);

  if (loading || !user || !['housekeeping', 'kitchen'].includes(user.role)) {
    return null;
  }
  if (needsPunchIn && !['/punch', '/profile'].includes(pathname)) {
    return null;
  }

  const navItems = [
    ...(user.role === 'housekeeping'
      ? [{ href: '/tasks', label: t.tasks, icon: Brush }]
      : []),
    { href: '/punch', label: t.punch, icon: Clock },
    { href: '/leave', label: t.leave, icon: CalendarOff },
    { href: '/profile', label: t.profile, icon: User },
  ];

  return (
    <div className="min-h-screen bg-canvas flex justify-center text-ink">
      <div className="relative flex min-h-screen w-full max-w-md flex-col bg-canvas border-x border-borderWarm/70">
        {/* Royal Blue Mobile Header */}
        <header className="sticky top-0 z-20 flex items-center justify-between bg-[#244B8F] text-white px-4 py-3 shadow-sm">
          <div className="min-w-0">
            <p className="truncate font-heading text-sm font-semibold text-white">
              {user.name}
            </p>
            <p className="text-[11px] text-blue-100 font-medium truncate">
              {user.role === 'housekeeping' ? 'Housekeeping' : 'Kitchen'}
              {employee?.shiftId
                ? ` · ${employee.shiftId.startTime}–${employee.shiftId.endTime}`
                : ''}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <ThemeToggle compact onDarkHeader />
            <div className="flex rounded-lg border border-white/20 bg-white/10 p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`rounded-md px-2 py-1 min-h-[30px] transition ${
                  lang === 'en' ? 'bg-brass text-white' : 'text-blue-100'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLang('hi')}
                className={`rounded-md px-2 py-1 min-h-[30px] transition ${
                  lang === 'hi' ? 'bg-brass text-white' : 'text-blue-100'
                }`}
              >
                हिं
              </button>
            </div>
            <NotificationBell onDarkHeader />
          </div>
        </header>

        {/* Scrollable Content */}
        <main className="flex-1 px-4 py-4 pb-24">
          {needsPunchIn && (
            <div className="mb-3 flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs font-medium text-amber-900">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <span>
                Punch in with your selfie first to unlock Tasks &amp; Leave. GPS location is captured automatically after taking the photo.
              </span>
            </div>
          )}
          {children}
        </main>

        {/* Fixed Bottom Navigation */}
        <nav
          aria-label="Staff navigation"
          className="fixed bottom-0 left-1/2 z-30 flex w-full max-w-md -translate-x-1/2 border-t border-borderWarm bg-surface/95 backdrop-blur-sm"
        >
          {navItems.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const locked = needsPunchIn && !['/punch', '/profile'].includes(item.href);
            const Icon = item.icon;
            if (locked) {
              return (
                <div
                  key={item.href}
                  title="Punch in first to unlock"
                  className="flex flex-1 flex-col items-center justify-center gap-1 py-2.5 min-h-[60px] text-xs font-medium text-inkMuted/45 cursor-not-allowed select-none"
                >
                  <div className="relative">
                    <Icon className="h-5 w-5 opacity-50" />
                    <Lock className="absolute -right-2 -top-1 h-3 w-3 text-amber-700" />
                  </div>
                  <span>{item.label}</span>
                </div>
              );
            }
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-1 flex-col items-center justify-center gap-1 py-2.5 min-h-[60px] text-xs font-medium transition duration-200 ${
                  active
                    ? 'text-navy border-t-2 border-brass font-semibold bg-navy-soft/70'
                    : 'text-inkMuted hover:text-ink'
                }`}
              >
                <Icon className={`h-5 w-5 ${active ? 'text-navy' : 'text-inkMuted'}`} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
