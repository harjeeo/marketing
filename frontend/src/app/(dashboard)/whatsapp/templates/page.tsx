'use client';

import { useEffect, useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Delete02Icon } from '@hugeicons/core-free-icons';
import { apiFetch, apiPath, getWorkspaceId, ApiError } from '@/lib/api';

interface Account {
  id: string;
  displayName: string;
}

interface Template {
  id: string;
  name: string;
  language: string;
  category: string;
  bodyText: string;
  status: string;
}

export default function TemplatesPage() {
  const workspaceId = getWorkspaceId()!;
  const [templates, setTemplates] = useState<Template[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    whatsappAccountId: '',
    name: '',
    language: 'en',
    category: 'MARKETING',
    bodyText: '',
  });

  function load() {
    apiFetch<Template[]>(apiPath(workspaceId, '/whatsapp/templates')).then(setTemplates);
    apiFetch<Account[]>(apiPath(workspaceId, '/whatsapp/accounts')).then(setAccounts);
  }

  useEffect(load, [workspaceId]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch(apiPath(workspaceId, '/whatsapp/templates'), {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setForm({ whatsappAccountId: '', name: '', language: 'en', category: 'MARKETING', bodyText: '' });
      setShowForm(false);
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong');
    }
  }

  async function handleDelete(id: string) {
    await apiFetch(apiPath(workspaceId, `/whatsapp/templates/${id}`), { method: 'DELETE' });
    load();
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-neutral-900">Templates</h1>
          <p className="mt-1 text-sm text-neutral-500">WhatsApp message templates</p>
        </div>
        <button
          onClick={() => setShowForm((s) => !s)}
          className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
        >
          {showForm ? 'Cancel' : 'New template'}
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="mt-6 grid grid-cols-2 gap-4 rounded-xl border border-neutral-200 bg-white p-6"
        >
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
            <span className="mb-1 block text-neutral-600">Category</span>
            <select
              value={form.category}
              onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 outline-none focus:border-emerald-500"
            >
              <option value="MARKETING">Marketing</option>
              <option value="UTILITY">Utility</option>
              <option value="AUTHENTICATION">Authentication</option>
            </select>
          </label>
          <label className="block text-sm">
            <span className="mb-1 block text-neutral-600">Template name</span>
            <input
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 outline-none focus:border-emerald-500"
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block text-neutral-600">Language code</span>
            <input
              value={form.language}
              onChange={(e) => setForm((f) => ({ ...f, language: e.target.value }))}
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 outline-none focus:border-emerald-500"
            />
          </label>
          <div className="col-span-2">
            <label className="block text-sm">
              <span className="mb-1 block text-neutral-600">Body text</span>
              <textarea
                required
                rows={3}
                value={form.bodyText}
                onChange={(e) => setForm((f) => ({ ...f, bodyText: e.target.value }))}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 outline-none focus:border-emerald-500"
              />
            </label>
          </div>
          {error && <p className="col-span-2 text-sm text-red-600">{error}</p>}
          <button
            type="submit"
            className="col-span-2 rounded-lg bg-emerald-600 py-2 text-sm font-medium text-white hover:bg-emerald-700"
          >
            Save template
          </button>
        </form>
      )}

      <div className="mt-6 grid grid-cols-2 gap-4">
        {templates.map((t) => (
          <div key={t.id} className="rounded-xl border border-neutral-200 bg-white p-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="font-medium text-neutral-900">{t.name}</p>
                <p className="text-xs text-neutral-500">
                  {t.category} · {t.language} · {t.status}
                </p>
              </div>
              <button onClick={() => handleDelete(t.id)} className="text-neutral-400 hover:text-red-600">
                <HugeiconsIcon icon={Delete02Icon} size={18} />
              </button>
            </div>
            <p className="mt-3 text-sm text-neutral-600">{t.bodyText}</p>
          </div>
        ))}
        {templates.length === 0 && (
          <p className="col-span-2 py-8 text-center text-sm text-neutral-500">No templates yet.</p>
        )}
      </div>
    </div>
  );
}
