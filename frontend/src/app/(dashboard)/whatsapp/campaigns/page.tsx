'use client';

import { useEffect, useState } from 'react';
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
}
interface Campaign {
  id: string;
  name: string;
  status: string;
  _count: { messages: number };
}

export default function CampaignsPage() {
  const workspaceId = getWorkspaceId()!;
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: '',
    whatsappAccountId: '',
    templateId: '',
    contactIds: [] as string[],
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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch(apiPath(workspaceId, '/whatsapp/campaigns'), {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setForm({ name: '', whatsappAccountId: '', templateId: '', contactIds: [] });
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
            <span className="mb-2 block text-sm text-neutral-600">
              Recipients ({form.contactIds.length} selected)
            </span>
            <div className="max-h-48 space-y-1 overflow-y-auto rounded-lg border border-neutral-200 p-3">
              {contacts
                .filter((c) => !c.optedOut)
                .map((c) => (
                  <label key={c.id} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={form.contactIds.includes(c.id)}
                      onChange={() => toggleContact(c.id)}
                    />
                    {c.name ?? c.phone} <span className="text-neutral-400">({c.phone})</span>
                  </label>
                ))}
              {contacts.length === 0 && (
                <p className="text-sm text-neutral-500">No contacts available.</p>
              )}
            </div>
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            type="submit"
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
          >
            Save campaign
          </button>
        </form>
      )}

      <div className="mt-6 overflow-hidden rounded-xl border border-neutral-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 text-left text-neutral-500">
            <tr>
              <th className="px-6 py-3 font-medium">Name</th>
              <th className="px-6 py-3 font-medium">Recipients</th>
              <th className="px-6 py-3 font-medium">Status</th>
              <th className="px-6 py-3"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {campaigns.map((c) => (
              <tr key={c.id}>
                <td className="px-6 py-3 text-neutral-800">{c.name}</td>
                <td className="px-6 py-3 text-neutral-600">{c._count.messages}</td>
                <td className="px-6 py-3">
                  <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs text-neutral-600">
                    {c.status}
                  </span>
                </td>
                <td className="px-6 py-3 text-right">
                  {(c.status === 'DRAFT' || c.status === 'SCHEDULED' || c.status === 'PAUSED') && (
                    <button
                      onClick={() => handleLaunch(c.id)}
                      className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-medium text-white hover:bg-emerald-700"
                    >
                      Launch
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {campaigns.length === 0 && (
              <tr>
                <td colSpan={4} className="px-6 py-8 text-center text-neutral-500">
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
