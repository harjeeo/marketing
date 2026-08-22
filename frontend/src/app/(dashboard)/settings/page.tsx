'use client';

import { useEffect, useState } from 'react';
import { apiFetch, getWorkspaceId, setWorkspaceId } from '@/lib/api';

interface Workspace {
  id: string;
  name: string;
  slug: string;
  role: string;
}

export default function SettingsPage() {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const currentWorkspaceId = getWorkspaceId();

  useEffect(() => {
    apiFetch<Workspace[]>('/workspaces/me').then(setWorkspaces);
  }, []);

  return (
    <div>
      <h1 className="text-2xl font-semibold text-neutral-900">Settings</h1>
      <p className="mt-1 text-sm text-neutral-500">Your workspaces</p>

      <div className="mt-6 divide-y divide-neutral-100 rounded-xl border border-neutral-200 bg-white">
        {workspaces.map((w) => (
          <div key={w.id} className="flex items-center justify-between px-6 py-4">
            <div>
              <p className="text-sm font-medium text-neutral-800">{w.name}</p>
              <p className="text-xs text-neutral-500">
                {w.slug} · {w.role}
              </p>
            </div>
            {w.id === currentWorkspaceId ? (
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-700">
                Active
              </span>
            ) : (
              <button
                onClick={() => {
                  setWorkspaceId(w.id);
                  window.location.reload();
                }}
                className="rounded-lg border border-neutral-300 px-3 py-1 text-xs text-neutral-600 hover:bg-neutral-50"
              >
                Switch
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
