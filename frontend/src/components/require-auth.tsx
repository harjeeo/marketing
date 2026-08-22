'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { getToken, getWorkspaceId } from '@/lib/api';

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const authenticated = typeof window !== 'undefined' && !!getToken() && !!getWorkspaceId();

  useEffect(() => {
    if (!authenticated) {
      router.replace('/login');
    }
  }, [authenticated, router]);

  if (!authenticated) return null;
  return <>{children}</>;
}
