'use client';

import { useEffect, useState } from 'react';
import { apiFetch, getWorkspaceId, setWorkspaceId, ApiError } from '@/lib/api';

interface Workspace {
  id: string;
  name: string;
  slug: string;
  role: string;
}

export default function SettingsPage() {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const currentWorkspaceId = getWorkspaceId();
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  function load() {
    apiFetch<Workspace[]>('/workspaces/me').then(setWorkspaces);
  }

  useEffect(load, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setCreating(true);
    try {
      const workspace = await apiFetch<Workspace>('/workspaces', {
        method: 'POST',
        body: JSON.stringify({ name }),
      });
      setName('');
      setShowForm(false);
      setWorkspaceId(workspace.id);
      window.location.reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to create workspace');
    } finally {
      setCreating(false);
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-neutral-900">Settings</h1>
          <p className="mt-1 text-sm text-neutral-500">Your workspaces</p>
        </div>
        <button
          onClick={() => setShowForm((s) => !s)}
          className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
        >
          {showForm ? 'Cancel' : 'New workspace'}
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="mt-6 flex items-end gap-3 rounded-xl border border-neutral-200 bg-white p-6"
        >
          <label className="block flex-1 text-sm">
            <span className="mb-1 block text-neutral-600">Workspace name</span>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Client Store Name"
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 outline-none focus:border-emerald-500"
            />
          </label>
          <button
            type="submit"
            disabled={creating}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {creating ? 'Creating…' : 'Create'}
          </button>
        </form>
      )}
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}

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
