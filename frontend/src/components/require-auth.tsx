'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getToken, getWorkspaceId } from '@/lib/api';

type AuthState = 'checking' | 'authenticated' | 'unauthenticated';

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [status, setStatus] = useState<AuthState>('checking');

  // One-time client-only read of localStorage on mount — not a reactive
  // external-store subscription, so the usual "avoid setState in effect"
  // guidance doesn't apply here.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (getToken() && getWorkspaceId()) {
      setStatus('authenticated');
    } else {
      setStatus('unauthenticated');
      router.replace('/login');
    }
  }, [router]);
  /* eslint-enable react-hooks/set-state-in-effect */

  if (status !== 'authenticated') return null;
  return <>{children}</>;
}
