'use client';

import { useEffect, useState } from 'react';
import { apiFetch, apiPath, getWorkspaceId } from '@/lib/api';

interface MessageLog {
  id: string;
  direction: 'OUTBOUND' | 'INBOUND';
  status: string;
  content: string;
  createdAt: string;
  contact: { name: string | null; phone: string } | null;
  campaign: { name: string } | null;
}

const statusColor: Record<string, string> = {
  QUEUED: 'bg-neutral-100 text-neutral-600',
  SENT: 'bg-blue-50 text-blue-700',
  DELIVERED: 'bg-emerald-50 text-emerald-700',
  READ: 'bg-purple-50 text-purple-700',
  FAILED: 'bg-red-50 text-red-700',
};

export default function InboxPage() {
  const workspaceId = getWorkspaceId()!;
  const [messages, setMessages] = useState<MessageLog[]>([]);

  useEffect(() => {
    apiFetch<MessageLog[]>(apiPath(workspaceId, '/whatsapp/messages')).then(setMessages);
  }, [workspaceId]);

  return (
    <div>
      <h1 className="text-2xl font-semibold text-neutral-900">Inbox</h1>
      <p className="mt-1 text-sm text-neutral-500">Message activity across all campaigns</p>

      <div className="mt-6 divide-y divide-neutral-100 rounded-xl border border-neutral-200 bg-white">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex items-start justify-between gap-4 px-6 py-4 ${
              m.direction === 'INBOUND' ? 'bg-emerald-50/40' : ''
            }`}
          >
            <div>
              <p className="text-sm font-medium text-neutral-800">
                {m.direction === 'INBOUND' ? (
                  <span className="mr-2 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700">
                    Reply
                  </span>
                ) : (
                  <span className="mr-2 rounded-full bg-neutral-100 px-2 py-0.5 text-xs font-medium text-neutral-500">
                    Sent
                  </span>
                )}
                {m.contact?.name ?? m.contact?.phone ?? 'Unknown contact'}
                {m.campaign && <span className="ml-2 text-xs text-neutral-400">via {m.campaign.name}</span>}
              </p>
              <p className="mt-1 text-sm text-neutral-600">{m.content}</p>
              <p className="mt-1 text-xs text-neutral-400">{new Date(m.createdAt).toLocaleString()}</p>
            </div>
            <span
              className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs ${statusColor[m.status] ?? 'bg-neutral-100 text-neutral-600'}`}
            >
              {m.status}
            </span>
          </div>
        ))}
        {messages.length === 0 && (
          <p className="px-6 py-8 text-center text-sm text-neutral-500">No messages yet.</p>
        )}
      </div>
    </div>
  );
}
