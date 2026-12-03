'use client';

import { useEffect, useMemo, useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { RefreshIcon } from '@hugeicons/core-free-icons';
import { apiFetch, apiPath, getWorkspaceId, ApiError } from '@/lib/api';

interface Account {
  id: string;
  displayName: string;
}
interface Template {
  id: string;
  name: string;
}
interface Contact {
  id: string;
  name: string | null;
  phone: string;
  optedOut: boolean;
  tags: string[];
}
interface Campaign {
  id: string;
  name: string;
  status: string;
  scheduledAt: string | null;
  _count: { messages: number };
  failedCount: number;
}

const statusColor: Record<string, string> = {
  DRAFT: 'bg-neutral-100 text-neutral-600',
  SCHEDULED: 'bg-blue-50 text-blue-700',
  RUNNING: 'bg-amber-50 text-amber-700',
  COMPLETED: 'bg-emerald-50 text-emerald-700',
  PAUSED: 'bg-neutral-100 text-neutral-600',
  FAILED: 'bg-red-50 text-red-700',
};

export default function CampaignsPage() {
  const workspaceId = getWorkspaceId()!;
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sendTiming, setSendTiming] = useState<'now' | 'later'>('now');
  const [segmentTags, setSegmentTags] = useState<string[]>([]);
  const [form, setForm] = useState({
    name: '',
    whatsappAccountId: '',
    templateId: '',
    contactIds: [] as string[],
    scheduledAt: '',
  });

  function load() {
    apiFetch<Campaign[]>(apiPath(workspaceId, '/whatsapp/campaigns')).then(setCampaigns);
    apiFetch<Account[]>(apiPath(workspaceId, '/whatsapp/accounts')).then(setAccounts);
    apiFetch<Template[]>(apiPath(workspaceId, '/whatsapp/templates')).then(setTemplates);
    apiFetch<Contact[]>(apiPath(workspaceId, '/whatsapp/contacts')).then(setContacts);
  }

  useEffect(load, [workspaceId]);

  function toggleContact(id: string) {
    setForm((f) => ({
      ...f,
      contactIds: f.contactIds.includes(id)
        ? f.contactIds.filter((c) => c !== id)
        : [...f.contactIds, id],
    }));
  }

  const allTags = useMemo(() => {
    const tags = new Set<string>();
    for (const c of contacts) for (const t of c.tags) tags.add(t);
    return [...tags].sort();
  }, [contacts]);

  const activeContacts = useMemo(() => contacts.filter((c) => !c.optedOut), [contacts]);

  const segmentedContacts = useMemo(() => {
    if (segmentTags.length === 0) return activeContacts;
    return activeContacts.filter((c) => segmentTags.every((t) => c.tags.includes(t)));
  }, [activeContacts, segmentTags]);

  function toggleSegmentTag(tag: string) {
    setSegmentTags((tags) => (tags.includes(tag) ? tags.filter((t) => t !== tag) : [...tags, tag]));
  }

  function selectSegment() {
    setForm((f) => ({ ...f, contactIds: segmentedContacts.map((c) => c.id) }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch(apiPath(workspaceId, '/whatsapp/campaigns'), {
        method: 'POST',
        body: JSON.stringify({
          name: form.name,
          whatsappAccountId: form.whatsappAccountId,
          templateId: form.templateId,
          contactIds: form.contactIds,
          scheduledAt:
            sendTiming === 'later' && form.scheduledAt
              ? new Date(form.scheduledAt).toISOString()
              : undefined,
        }),
      });
      setForm({ name: '', whatsappAccountId: '', templateId: '', contactIds: [], scheduledAt: '' });
      setSendTiming('now');
      setShowForm(false);
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong');
    }
  }

  async function handleLaunch(id: string) {
    await apiFetch(apiPath(workspaceId, `/whatsapp/campaigns/${id}/launch`), { method: 'PATCH' });
    load();
  }

  async function handleCancelSchedule(id: string) {
    await apiFetch(apiPath(workspaceId, `/whatsapp/campaigns/${id}/cancel-schedule`), {
      method: 'PATCH',
    });
    load();
  }

  async function handleRetryFailed(id: string) {
    setError(null);
    try {
      await apiFetch(apiPath(workspaceId, `/whatsapp/campaigns/${id}/retry-failed`), {
        method: 'PATCH',
      });
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to retry');
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-neutral-900">Campaigns</h1>
          <p className="mt-1 text-sm text-neutral-500">WhatsApp campaigns</p>
        </div>
        <button
          onClick={() => setShowForm((s) => !s)}
          className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
        >
          {showForm ? 'Cancel' : 'New campaign'}
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="mt-6 space-y-4 rounded-xl border border-neutral-200 bg-white p-6"
        >
          <label className="block text-sm">
            <span className="mb-1 block text-neutral-600">Campaign name</span>
            <input
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 outline-none focus:border-emerald-500"
            />
          </label>

          <div className="grid grid-cols-2 gap-4">
            <label className="block text-sm">
              <span className="mb-1 block text-neutral-600">WhatsApp account</span>
              <select
                required
                value={form.whatsappAccountId}
                onChange={(e) => setForm((f) => ({ ...f, whatsappAccountId: e.target.value }))}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 outline-none focus:border-emerald-500"
              >
                <option value="">Select account</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.displayName}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm">
              <span className="mb-1 block text-neutral-600">Template</span>
              <select
                required
                value={form.templateId}
                onChange={(e) => setForm((f) => ({ ...f, templateId: e.target.value }))}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 outline-none focus:border-emerald-500"
              >
                <option value="">Select template</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div>
            <span className="mb-2 block text-sm text-neutral-600">Send</span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setSendTiming('now')}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                  sendTiming === 'now'
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                    : 'border-neutral-300 text-neutral-600 hover:bg-neutral-50'
                }`}
              >
                Now
              </button>
              <button
                type="button"
                onClick={() => setSendTiming('later')}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                  sendTiming === 'later'
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                    : 'border-neutral-300 text-neutral-600 hover:bg-neutral-50'
                }`}
              >
                Schedule for later
              </button>
            </div>
            {sendTiming === 'later' && (
              <input
                type="datetime-local"
                required
                value={form.scheduledAt}
                onChange={(e) => setForm((f) => ({ ...f, scheduledAt: e.target.value }))}
                className="mt-2 rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-emerald-500"
              />
            )}
          </div>

          <div>
            <span className="mb-2 block text-sm text-neutral-600">
              Recipients ({form.contactIds.length} selected)
            </span>

            {allTags.length > 0 && (
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className="text-xs text-neutral-500">Segment:</span>
                {allTags.map((tag) => {
                  const active = segmentTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleSegmentTag(tag)}
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                        active
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                          : 'border-neutral-300 text-neutral-600 hover:bg-neutral-50'
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={selectSegment}
                  className="text-xs font-medium text-emerald-700 hover:underline"
                >
                  Select all ({segmentedContacts.length})
                </button>
              </div>
            )}

            <div className="max-h-48 space-y-1 overflow-y-auto rounded-lg border border-neutral-200 p-3">
              {segmentedContacts.map((c) => (
                <label key={c.id} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={form.contactIds.includes(c.id)}
                    onChange={() => toggleContact(c.id)}
                  />
                  {c.name ?? c.phone} <span className="text-neutral-400">({c.phone})</span>
                </label>
              ))}
              {segmentedContacts.length === 0 && (
                <p className="text-sm text-neutral-500">No contacts match this segment.</p>
              )}
            </div>
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            type="submit"
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
          >
            {sendTiming === 'later' ? 'Schedule campaign' : 'Save campaign'}
          </button>
        </form>
      )}

      {!showForm && error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      <div className="mt-6 overflow-hidden rounded-xl border border-neutral-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 text-left text-neutral-500">
            <tr>
              <th className="px-6 py-3 font-medium">Name</th>
              <th className="px-6 py-3 font-medium">Recipients</th>
              <th className="px-6 py-3 font-medium">Scheduled</th>
              <th className="px-6 py-3 font-medium">Status</th>
              <th className="px-6 py-3"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {campaigns.map((c) => (
              <tr key={c.id}>
                <td className="px-6 py-3 text-neutral-800">{c.name}</td>
                <td className="px-6 py-3 text-neutral-600">
                  {c._count.messages}
                  {c.failedCount > 0 && (
                    <span className="ml-2 rounded-full bg-red-50 px-2 py-0.5 text-xs text-red-600">
                      {c.failedCount} failed
                    </span>
                  )}
                </td>
                <td className="px-6 py-3 text-neutral-600">
                  {c.scheduledAt ? new Date(c.scheduledAt).toLocaleString() : '—'}
                </td>
                <td className="px-6 py-3">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs ${statusColor[c.status] ?? 'bg-neutral-100 text-neutral-600'}`}
                  >
                    {c.status}
                  </span>
                </td>
                <td className="px-6 py-3 text-right">
                  <div className="flex justify-end gap-2">
                    {(c.status === 'DRAFT' || c.status === 'SCHEDULED' || c.status === 'PAUSED') && (
                      <button
                        onClick={() => handleLaunch(c.id)}
                        className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-medium text-white hover:bg-emerald-700"
                      >
                        {c.status === 'SCHEDULED' ? 'Send now' : 'Launch'}
                      </button>
                    )}
                    {c.status === 'SCHEDULED' && (
                      <button
                        onClick={() => handleCancelSchedule(c.id)}
                        className="rounded-lg border border-neutral-300 px-3 py-1 text-xs font-medium text-neutral-600 hover:bg-neutral-50"
                      >
                        Cancel
                      </button>
                    )}
                    {c.failedCount > 0 &&
                      (c.status === 'COMPLETED' || c.status === 'PAUSED' || c.status === 'FAILED') && (
                        <button
                          onClick={() => handleRetryFailed(c.id)}
                          className="flex items-center gap-1 rounded-lg border border-neutral-300 px-3 py-1 text-xs font-medium text-neutral-600 hover:bg-neutral-50"
                        >
                          <HugeiconsIcon icon={RefreshIcon} size={14} />
                          Retry failed
                        </button>
                      )}
                  </div>
                </td>
              </tr>
            ))}
            {campaigns.length === 0 && (
              <tr>
                <td colSpan={5} className="px-6 py-8 text-center text-neutral-500">
                  No campaigns yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
