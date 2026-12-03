'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  Delete02Icon,
  Upload01Icon,
  Download01Icon,
  Tag01Icon,
  Cancel01Icon,
} from '@hugeicons/core-free-icons';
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
  const [form, setForm] = useState({ name: '', phone: '', tags: '' });
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [importing, setImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [activeTags, setActiveTags] = useState<string[]>([]);
  const [editingTagsFor, setEditingTagsFor] = useState<string | null>(null);
  const [newTagInput, setNewTagInput] = useState('');

  function load() {
    apiFetch<Contact[]>(apiPath(workspaceId, '/whatsapp/contacts')).then(setContacts);
  }

  useEffect(load, [workspaceId]);

  const allTags = useMemo(() => {
    const tags = new Set<string>();
    for (const c of contacts) for (const t of c.tags) tags.add(t);
    return [...tags].sort();
  }, [contacts]);

  const visibleContacts = useMemo(() => {
    if (activeTags.length === 0) return contacts;
    return contacts.filter((c) => activeTags.every((t) => c.tags.includes(t)));
  }, [contacts, activeTags]);

  function toggleTagFilter(tag: string) {
    setActiveTags((tags) => (tags.includes(tag) ? tags.filter((t) => t !== tag) : [...tags, tag]));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch(apiPath(workspaceId, '/whatsapp/contacts'), {
        method: 'POST',
        body: JSON.stringify({
          name: form.name,
          phone: form.phone,
          tags: form.tags
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
        }),
      });
      setForm({ name: '', phone: '', tags: '' });
      setShowForm(false);
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong');
    }
  }

  async function handleAddTag(contact: Contact) {
    const tag = newTagInput.trim();
    setNewTagInput('');
    if (!tag || contact.tags.includes(tag)) return;
    await apiFetch(apiPath(workspaceId, `/whatsapp/contacts/${contact.id}`), {
      method: 'PATCH',
      body: JSON.stringify({ tags: [...contact.tags, tag] }),
    });
    load();
  }

  async function handleRemoveTag(contact: Contact, tag: string) {
    await apiFetch(apiPath(workspaceId, `/whatsapp/contacts/${contact.id}`), {
      method: 'PATCH',
      body: JSON.stringify({ tags: contact.tags.filter((t) => t !== tag) }),
    });
    load();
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
          <label className="col-span-2 block text-sm">
            <span className="mb-1 block text-neutral-600">Tags (comma separated)</span>
            <input
              value={form.tags}
              onChange={(e) => setForm((f) => ({ ...f, tags: e.target.value }))}
              placeholder="vip, mumbai, cold-lead"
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

      {allTags.length > 0 && (
        <div className="mt-6 flex flex-wrap items-center gap-2">
          <HugeiconsIcon icon={Tag01Icon} size={16} className="text-neutral-400" />
          <span className="text-xs font-medium text-neutral-500">Filter by segment:</span>
          {allTags.map((tag) => {
            const active = activeTags.includes(tag);
            return (
              <button
                key={tag}
                onClick={() => toggleTagFilter(tag)}
                className={`rounded-full border px-3 py-1 text-xs font-medium ${
                  active
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                    : 'border-neutral-300 text-neutral-600 hover:bg-neutral-50'
                }`}
              >
                {tag}
              </button>
            );
          })}
          {activeTags.length > 0 && (
            <button
              onClick={() => setActiveTags([])}
              className="text-xs font-medium text-neutral-400 hover:text-neutral-700"
            >
              Clear
            </button>
          )}
        </div>
      )}

      <div className="mt-6 overflow-hidden rounded-xl border border-neutral-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 text-left text-neutral-500">
            <tr>
              <th className="px-6 py-3 font-medium">Name</th>
              <th className="px-6 py-3 font-medium">Phone</th>
              <th className="px-6 py-3 font-medium">Tags</th>
              <th className="px-6 py-3 font-medium">Status</th>
              <th className="px-6 py-3"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {visibleContacts.map((c) => (
              <tr key={c.id}>
                <td className="px-6 py-3 text-neutral-800">{c.name ?? '—'}</td>
                <td className="px-6 py-3 text-neutral-600">{c.phone}</td>
                <td className="px-6 py-3">
                  <div className="flex flex-wrap items-center gap-1">
                    {c.tags.map((tag) => (
                      <span
                        key={tag}
                        className="flex items-center gap-1 rounded-full bg-neutral-100 px-2 py-0.5 text-xs text-neutral-600"
                      >
                        {tag}
                        <button
                          onClick={() => handleRemoveTag(c, tag)}
                          className="text-neutral-400 hover:text-red-600"
                        >
                          <HugeiconsIcon icon={Cancel01Icon} size={11} />
                        </button>
                      </span>
                    ))}
                    {editingTagsFor === c.id ? (
                      <input
                        autoFocus
                        value={newTagInput}
                        onChange={(e) => setNewTagInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddTag(c);
                          }
                        }}
                        onBlur={() => {
                          if (newTagInput.trim()) handleAddTag(c);
                          setEditingTagsFor(null);
                        }}
                        placeholder="new tag"
                        className="w-20 rounded-full border border-neutral-300 px-2 py-0.5 text-xs outline-none focus:border-emerald-500"
                      />
                    ) : (
                      <button
                        onClick={() => {
                          setEditingTagsFor(c.id);
                          setNewTagInput('');
                        }}
                        className="rounded-full border border-dashed border-neutral-300 px-2 py-0.5 text-xs text-neutral-400 hover:border-emerald-500 hover:text-emerald-600"
                      >
                        + tag
                      </button>
                    )}
                  </div>
                </td>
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
            {visibleContacts.length === 0 && (
              <tr>
                <td colSpan={5} className="px-6 py-8 text-center text-neutral-500">
                  {contacts.length === 0 ? 'No contacts yet.' : 'No contacts match this filter.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
