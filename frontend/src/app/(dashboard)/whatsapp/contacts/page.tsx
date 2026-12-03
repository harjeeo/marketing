'use client';

import { useEffect, useRef, useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Delete02Icon, Upload01Icon, Download01Icon } from '@hugeicons/core-free-icons';
import { apiFetch, apiPath, getWorkspaceId, getToken, ApiError } from '@/lib/api';

interface Contact {
  id: string;
  name: string | null;
  phone: string;
  optedOut: boolean;
  tags: string[];
}

interface ImportResult {
  imported: number;
  skipped: number;
  errors: string[];
}

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

export default function ContactsPage() {
  const workspaceId = getWorkspaceId()!;
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ name: '', phone: '' });
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [importing, setImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function load() {
    apiFetch<Contact[]>(apiPath(workspaceId, '/whatsapp/contacts')).then(setContacts);
  }

  useEffect(load, [workspaceId]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch(apiPath(workspaceId, '/whatsapp/contacts'), {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setForm({ name: '', phone: '' });
      setShowForm(false);
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong');
    }
  }

  async function handleDelete(id: string) {
    await apiFetch(apiPath(workspaceId, `/whatsapp/contacts/${id}`), { method: 'DELETE' });
    load();
  }

  async function handleImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    setImportResult(null);
    setError(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const response = await fetch(
        `${API_URL}${apiPath(workspaceId, '/whatsapp/contacts/import')}`,
        { method: 'POST', headers: { Authorization: `Bearer ${getToken()}` }, body: formData },
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.message ?? 'Import failed');
      setImportResult(data);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed');
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  async function handleExport() {
    const response = await fetch(`${API_URL}${apiPath(workspaceId, '/whatsapp/contacts/export')}`, {
      headers: { Authorization: `Bearer ${getToken()}` },
    });
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'contacts.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-neutral-900">Contacts</h1>
          <p className="mt-1 text-sm text-neutral-500">WhatsApp contact list</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={handleExport}
            className="flex items-center gap-2 rounded-lg border border-neutral-300 px-4 py-2 text-sm font-medium text-neutral-600 hover:bg-neutral-50"
          >
            <HugeiconsIcon icon={Download01Icon} size={16} />
            Export CSV
          </button>
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-neutral-300 px-4 py-2 text-sm font-medium text-neutral-600 hover:bg-neutral-50">
            <HugeiconsIcon icon={Upload01Icon} size={16} />
            {importing ? 'Importing…' : 'Import CSV'}
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv"
              onChange={handleImport}
              className="hidden"
            />
          </label>
          <button
            onClick={() => setShowForm((s) => !s)}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
          >
            {showForm ? 'Cancel' : 'Add contact'}
          </button>
        </div>
      </div>

      {importResult && (
        <div className="mt-4 rounded-lg border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm">
          <p className="text-neutral-700">
            Imported <strong>{importResult.imported}</strong>, skipped{' '}
            <strong>{importResult.skipped}</strong> (already existed)
            {importResult.errors.length > 0 && `, ${importResult.errors.length} error(s)`}.
          </p>
          {importResult.errors.length > 0 && (
            <ul className="mt-1 list-inside list-disc text-red-600">
              {importResult.errors.map((e, i) => (
                <li key={i}>{e}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="mt-6 grid grid-cols-2 gap-4 rounded-xl border border-neutral-200 bg-white p-6"
        >
          <label className="block text-sm">
            <span className="mb-1 block text-neutral-600">Name</span>
            <input
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 outline-none focus:border-emerald-500"
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block text-neutral-600">Phone (with country code)</span>
            <input
              required
              value={form.phone}
              onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
              placeholder="+91XXXXXXXXXX"
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 outline-none focus:border-emerald-500"
            />
          </label>
          {error && <p className="col-span-2 text-sm text-red-600">{error}</p>}
          <button
            type="submit"
            className="col-span-2 rounded-lg bg-emerald-600 py-2 text-sm font-medium text-white hover:bg-emerald-700"
          >
            Save contact
          </button>
        </form>
      )}
      {!showForm && error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      <div className="mt-6 overflow-hidden rounded-xl border border-neutral-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 text-left text-neutral-500">
            <tr>
              <th className="px-6 py-3 font-medium">Name</th>
              <th className="px-6 py-3 font-medium">Phone</th>
              <th className="px-6 py-3 font-medium">Status</th>
              <th className="px-6 py-3"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {contacts.map((c) => (
              <tr key={c.id}>
                <td className="px-6 py-3 text-neutral-800">{c.name ?? '—'}</td>
                <td className="px-6 py-3 text-neutral-600">{c.phone}</td>
                <td className="px-6 py-3">
                  {c.optedOut ? (
                    <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs text-red-600">
                      Opted out
                    </span>
                  ) : (
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-700">
                      Active
                    </span>
                  )}
                </td>
                <td className="px-6 py-3 text-right">
                  <button onClick={() => handleDelete(c.id)} className="text-neutral-400 hover:text-red-600">
                    <HugeiconsIcon icon={Delete02Icon} size={18} />
                  </button>
                </td>
              </tr>
            ))}
            {contacts.length === 0 && (
              <tr>
                <td colSpan={4} className="px-6 py-8 text-center text-neutral-500">
                  No contacts yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
