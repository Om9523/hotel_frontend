'use client';

import React from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { STAFF_TEXT } from '@/lib/i18n';
import { KeyRound, LogOut } from 'lucide-react';

export default function StaffProfilePage() {
  const { user, employee, logout, lang, setLang } = useAuth();
  const t = STAFF_TEXT[lang];

  if (!user) return null;

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-borderWarm bg-surface p-5 shadow-card space-y-3">
        <div>
          <p className="text-xs font-mono font-semibold text-brass">
            {user.employeeCode}
          </p>
          <h1 className="text-lg font-bold text-navy">{user.name}</h1>
          <p className="text-xs text-inkMuted capitalize">
            {user.role} · {user.mobile}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 border-t border-borderWarm pt-3 text-xs">
          <div>
            <p className="text-inkMuted">{t.assignedShift}</p>
            <p className="mt-0.5 font-semibold text-ink">
              {employee?.shiftId
                ? `${employee.shiftId.name} (${employee.shiftId.startTime}–${employee.shiftId.endTime})`
                : '—'}
            </p>
          </div>
          <div>
            <p className="text-inkMuted">Daily Rate</p>
            <p className="mt-0.5 font-semibold text-ink tabular-nums">
              ₹{employee?.dailyRate?.toLocaleString('en-IN') || '—'}
            </p>
          </div>
        </div>
      </div>

      <div className="rounded-lg border border-borderWarm bg-surface p-4 shadow-card flex items-center justify-between">
        <span className="text-sm font-medium text-ink">{t.language}</span>
        <div className="flex rounded-md border border-borderWarm bg-mutedSurface p-0.5">
          <button
            type="button"
            onClick={() => setLang('en')}
            className={`rounded px-3 py-1.5 text-xs font-semibold ${
              lang === 'en' ? 'bg-navy text-white' : 'text-inkMuted'
            }`}
          >
            English
          </button>
          <button
            type="button"
            onClick={() => setLang('hi')}
            className={`rounded px-3 py-1.5 text-xs font-semibold ${
              lang === 'hi' ? 'bg-navy text-white' : 'text-inkMuted'
            }`}
          >
            हिन्दी
          </button>
        </div>
      </div>

      <Link
        href="/change-password"
        className="flex w-full min-h-[52px] items-center justify-center gap-2 rounded-md border border-borderWarm bg-surface text-sm font-semibold text-navy shadow-card"
      >
        <KeyRound className="h-4 w-4" />
        <span>{t.changePassword}</span>
      </Link>

      <button
        type="button"
        onClick={logout}
        className="flex w-full min-h-[52px] items-center justify-center gap-2 rounded-md border border-red-200 bg-red-50 text-sm font-semibold text-red-800"
      >
        <LogOut className="h-4 w-4" />
        <span>{t.logout}</span>
      </button>
    </div>
  );
}
