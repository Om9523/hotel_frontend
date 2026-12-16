'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch, setAuthTokens, clearAuthTokens } from '@/lib/api';
import { Employee, User } from '@/lib/types';

interface AuthContextValue {
  user: User | null;
  employee: Employee | null;
  hasPunchedInToday: boolean;
  loading: boolean;
  login: (identifier: string, password: string) => Promise<User & { hasPunchedInToday?: boolean }>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<void>;
  lang: 'en' | 'hi';
  setLang: (l: 'en' | 'hi') => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const TOUR_ROLES: User['role'][] = ['sales_agent', 'operations', 'accounts'];

export function getHomeRouteForRole(role: User['role'], hasPunchedInToday = true) {
  if (role !== 'super_admin' && !TOUR_ROLES.includes(role) && !hasPunchedInToday) {
    if (role === 'manager' || role === 'reception') return '/my-attendance';
    if (role === 'housekeeping' || role === 'kitchen') return '/punch';
  }
  switch (role) {
    case 'super_admin':
    case 'manager':
    case 'reception':
      return '/dashboard';
    case 'sales_agent':
      return '/tour/inbox';
    case 'operations':
      return '/tour/bookings';
    case 'accounts':
      return '/tour/accounts';
    case 'housekeeping':
      return '/tasks';
    case 'kitchen':
      return '/punch';
    default:
      return '/login';
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [hasPunchedInToday, setHasPunchedInToday] = useState(true);
  const [loading, setLoading] = useState(true);
  const [lang, setLangState] = useState<'en' | 'hi'>('en');
  const router = useRouter();

  const refreshMe = useCallback(async () => {
    try {
      const data = await apiFetch<{
        user: User;
        employee: Employee | null;
        hasPunchedInToday?: boolean;
      }>('/auth/me');
      setUser(data.user);
      setEmployee(data.employee);
      setHasPunchedInToday(
        data.user.role === 'super_admin' || TOUR_ROLES.includes(data.user.role)
          ? true
          : Boolean(data.hasPunchedInToday)
      );
      if (data.employee?.preferredLanguage) {
        setLangState(data.employee.preferredLanguage);
      }
    } catch {
      clearAuthTokens();
    setUser(null);
      setEmployee(null);
      setHasPunchedInToday(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  const login = async (identifier: string, password: string) => {
    const data = await apiFetch<{
      accessToken?: string;
      refreshToken?: string;
      user: User;
      employee: Employee | null;
      hasPunchedInToday?: boolean;
    }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    });
    setAuthTokens(data.accessToken, data.refreshToken);
    const punched =
      data.user.role === 'super_admin' || TOUR_ROLES.includes(data.user.role)
        ? true
        : Boolean(data.hasPunchedInToday);
    setUser(data.user);
    setEmployee(data.employee);
    setHasPunchedInToday(punched);
    if (data.employee?.preferredLanguage) {
      setLangState(data.employee.preferredLanguage);
    }
    return { ...data.user, hasPunchedInToday: punched };
  };

  const logout = async () => {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } catch {
      // Ignore logout network error
    }
    clearAuthTokens();
    setUser(null);
    setEmployee(null);
    setHasPunchedInToday(true);
    router.push('/login');
  };

  const setLang = async (l: 'en' | 'hi') => {
    setLangState(l);
    if (employee) {
      try {
        await apiFetch('/employees/me/language', {
          method: 'PATCH',
          body: JSON.stringify({ preferredLanguage: l }),
        });
      } catch {
        // Non-critical UI preference sync
      }
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        employee,
        hasPunchedInToday,
        loading,
        login,
        logout,
        refreshMe,
        lang,
        setLang,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
