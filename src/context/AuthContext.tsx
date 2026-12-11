'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api';
import { Employee, User } from '@/lib/types';

interface AuthContextValue {
  user: User | null;
  employee: Employee | null;
  loading: boolean;
  login: (identifier: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<void>;
  lang: 'en' | 'hi';
  setLang: (l: 'en' | 'hi') => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function getHomeRouteForRole(role: User['role']) {
  switch (role) {
    case 'super_admin':
    case 'manager':
    case 'reception':
      return '/dashboard';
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
  const [loading, setLoading] = useState(true);
  const [lang, setLangState] = useState<'en' | 'hi'>('en');
  const router = useRouter();

  const refreshMe = useCallback(async () => {
    try {
      const data = await apiFetch<{ user: User; employee: Employee | null }>('/auth/me');
      setUser(data.user);
      setEmployee(data.employee);
      if (data.employee?.preferredLanguage) {
        setLangState(data.employee.preferredLanguage);
      }
    } catch {
      setUser(null);
      setEmployee(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  const login = async (identifier: string, password: string) => {
    const data = await apiFetch<{ user: User; employee: Employee | null }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    });
    setUser(data.user);
    setEmployee(data.employee);
    if (data.employee?.preferredLanguage) {
      setLangState(data.employee.preferredLanguage);
    }
    return data.user;
  };

  const logout = async () => {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } catch {
      // Ignore logout network error
    }
    setUser(null);
    setEmployee(null);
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
      value={{ user, employee, loading, login, logout, refreshMe, lang, setLang }}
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
