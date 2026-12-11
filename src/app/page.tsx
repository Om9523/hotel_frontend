'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth, getHomeRouteForRole } from '@/context/AuthContext';

export default function HomePage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace('/login');
    } else if (user.mustChangePassword) {
      router.replace('/change-password');
    } else {
      router.replace(getHomeRouteForRole(user.role));
    }
  }, [user, loading, router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas">
      <div className="text-center">
        <p className="font-serif text-2xl font-semibold text-navy">
          Hotel Raj Residency
        </p>
        <p className="mt-2 text-xs text-inkMuted">Loading workspace...</p>
      </div>
    </div>
  );
}
