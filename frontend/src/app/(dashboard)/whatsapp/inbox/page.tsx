'use client';

import { useEffect, useMemo, useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Sent02Icon } from '@hugeicons/core-free-icons';
import { apiFetch, apiPath, getWorkspaceId, ApiError } from '@/lib/api';

interface MessageLog {
  id: string;
  direction: 'OUTBOUND' | 'INBOUND';
  status: string;
  content: string;
  createdAt: string;
  contact: { id: string; name: string | null; phone: string } | null;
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
  const [selectedContactId, setSelectedContactId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function load() {
    apiFetch<MessageLog[]>(apiPath(workspaceId, '/whatsapp/messages')).then((data) => {
      setMessages(data);
      setSelectedContactId((current) => current ?? data.find((m) => m.contact)?.contact?.id ?? null);
    });
  }

  useEffect(load, [workspaceId]);

  const conversations = useMemo(() => {
    const byContact = new Map<string, { contact: NonNullable<MessageLog['contact']>; latest: MessageLog }>();
    for (const m of messages) {
      if (!m.contact) continue;
      const existing = byContact.get(m.contact.id);
      if (!existing || new Date(m.createdAt) > new Date(existing.latest.createdAt)) {
        byContact.set(m.contact.id, { contact: m.contact, latest: m });
      }
    }
    return [...byContact.values()].sort(
      (a, b) => new Date(b.latest.createdAt).getTime() - new Date(a.latest.createdAt).getTime(),
    );
  }, [messages]);

  const thread = useMemo(
    () =>
      messages
        .filter((m) => m.contact?.id === selectedContactId)
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()),
    [messages, selectedContactId],
  );

  const selectedContact = conversations.find((c) => c.contact.id === selectedContactId)?.contact;

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedContactId || !draft.trim()) return;
    setSending(true);
    setError(null);
    try {
      await apiFetch(apiPath(workspaceId, '/whatsapp/messages/reply'), {
        method: 'POST',
        body: JSON.stringify({ contactId: selectedContactId, text: draft.trim() }),
      });
      setDraft('');
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to send reply');
    } finally {
      setSending(false);
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold text-neutral-900">Inbox</h1>
      <p className="mt-1 text-sm text-neutral-500">WhatsApp conversations</p>

      <div className="mt-6 flex h-[calc(100vh-220px)] overflow-hidden rounded-xl border border-neutral-200 bg-white">
        {/* Conversation list */}
        <div className="w-72 shrink-0 overflow-y-auto border-r border-neutral-100">
          {conversations.map(({ contact, latest }) => (
            <button
              key={contact.id}
              onClick={() => setSelectedContactId(contact.id)}
              className={`block w-full border-b border-neutral-50 px-4 py-3 text-left transition-colors ${
                contact.id === selectedContactId ? 'bg-emerald-50' : 'hover:bg-neutral-50'
              }`}
            >
              <p className="truncate text-sm font-medium text-neutral-800">
                {contact.name ?? contact.phone}
              </p>
              <p className="mt-0.5 truncate text-xs text-neutral-500">{latest.content}</p>
            </button>
          ))}
          {conversations.length === 0 && (
            <p className="px-4 py-8 text-center text-sm text-neutral-500">No conversations yet.</p>
          )}
        </div>

        {/* Thread */}
        <div className="flex flex-1 flex-col">
          {selectedContact ? (
            <>
              <div className="border-b border-neutral-100 px-6 py-3">
                <p className="text-sm font-medium text-neutral-800">
                  {selectedContact.name ?? selectedContact.phone}
                </p>
                <p className="text-xs text-neutral-400">{selectedContact.phone}</p>
              </div>

              <div className="flex-1 space-y-3 overflow-y-auto bg-neutral-50 px-6 py-4">
                {thread.map((m) => (
                  <div
                    key={m.id}
                    className={`flex ${m.direction === 'OUTBOUND' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-md rounded-2xl px-4 py-2 text-sm ${
                        m.direction === 'OUTBOUND'
                          ? 'bg-emerald-600 text-white'
                          : 'border border-neutral-200 bg-white text-neutral-800'
                      }`}
                    >
                      <p>{m.content}</p>
                      <div
                        className={`mt-1 flex items-center gap-2 text-[11px] ${
                          m.direction === 'OUTBOUND' ? 'text-emerald-100' : 'text-neutral-400'
                        }`}
                      >
                        <span>{new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        {m.direction === 'OUTBOUND' && (
                          <span
                            className={`rounded-full px-1.5 py-0.5 ${statusColor[m.status] ?? 'bg-white/20'}`}
                          >
                            {m.status}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <form onSubmit={handleSend} className="flex items-center gap-2 border-t border-neutral-100 p-3">
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Type a reply…"
                  className="flex-1 rounded-full border border-neutral-300 px-4 py-2 text-sm outline-none focus:border-emerald-500"
                />
                <button
                  type="submit"
                  disabled={sending || !draft.trim()}
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  <HugeiconsIcon icon={Sent02Icon} size={18} />
                </button>
              </form>
              {error && <p className="px-3 pb-2 text-xs text-red-600">{error}</p>}
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center text-sm text-neutral-500">
              Select a conversation
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
