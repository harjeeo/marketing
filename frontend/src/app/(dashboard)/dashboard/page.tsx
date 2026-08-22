'use client';

import { useEffect, useState } from 'react';
import { apiFetch, apiPath, getWorkspaceId } from '@/lib/api';

interface Campaign {
  id: string;
  name: string;
  status: string;
}

export default function DashboardPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const workspaceId = getWorkspaceId();
    if (!workspaceId) return;
    apiFetch<Campaign[]>(apiPath(workspaceId, '/whatsapp/campaigns'))
      .then(setCampaigns)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <h1 className="text-2xl font-semibold text-neutral-900">Dashboard</h1>
      <p className="mt-1 text-sm text-neutral-500">WhatsApp marketing overview</p>

      <div className="mt-8 grid grid-cols-3 gap-4">
        <StatCard label="Total campaigns" value={campaigns.length} />
        <StatCard
          label="Running"
          value={campaigns.filter((c) => c.status === 'RUNNING').length}
        />
        <StatCard
          label="Completed"
          value={campaigns.filter((c) => c.status === 'COMPLETED').length}
        />
      </div>

      <div className="mt-8 rounded-xl border border-neutral-200 bg-white p-6">
        <h2 className="mb-4 text-sm font-medium text-neutral-900">Recent campaigns</h2>
        {loading ? (
          <p className="text-sm text-neutral-500">Loading…</p>
        ) : campaigns.length === 0 ? (
          <p className="text-sm text-neutral-500">
            No campaigns yet. Head to WhatsApp Campaigns to create one.
          </p>
        ) : (
          <ul className="divide-y divide-neutral-100">
            {campaigns.slice(0, 5).map((c) => (
              <li key={c.id} className="flex items-center justify-between py-3 text-sm">
                <span className="text-neutral-800">{c.name}</span>
                <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs text-neutral-600">
                  {c.status}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-neutral-200 bg-white p-6">
      <p className="text-sm text-neutral-500">{label}</p>
      <p className="mt-2 text-3xl font-semibold text-neutral-900">{value}</p>
    </div>
  );
}
