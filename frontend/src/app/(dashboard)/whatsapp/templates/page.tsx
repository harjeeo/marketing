'use client';

import { useEffect, useRef, useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  Delete02Icon,
  TextBoldIcon,
  TextItalicIcon,
  TextStrikethroughIcon,
  Image01Icon,
} from '@hugeicons/core-free-icons';
import { apiFetch, apiPath, getWorkspaceId, getToken, ApiError } from '@/lib/api';

interface Account {
  id: string;
  displayName: string;
}

interface Template {
  id: string;
  name: string;
  language: string;
  category: string;
  headerType: 'NONE' | 'TEXT' | 'IMAGE';
  headerText: string | null;
  bodyText: string;
  status: string;
  rejectionReason: string | null;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

const emptyForm = {
  whatsappAccountId: '',
  name: '',
  language: 'en_US',
  category: 'MARKETING',
  headerType: 'NONE' as 'NONE' | 'TEXT' | 'IMAGE',
  headerText: '',
  headerImageHandle: '',
  bodyText: '',
};

export default function TemplatesPage() {
  const workspaceId = getWorkspaceId()!;
  const [templates, setTemplates] = useState<Template[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  function load() {
    apiFetch<Template[]>(apiPath(workspaceId, '/whatsapp/templates')).then(setTemplates);
    apiFetch<Account[]>(apiPath(workspaceId, '/whatsapp/accounts')).then(setAccounts);
  }

  useEffect(load, [workspaceId]);

  function wrapSelection(marker: string) {
    const textarea = bodyRef.current;
    if (!textarea) return;
    const { selectionStart, selectionEnd, value } = textarea;
    const selected = value.slice(selectionStart, selectionEnd) || 'text';
    const next = `${value.slice(0, selectionStart)}${marker}${selected}${marker}${value.slice(selectionEnd)}`;
    setForm((f) => ({ ...f, bodyText: next }));
    requestAnimationFrame(() => {
      textarea.focus();
      const cursor = selectionStart + marker.length + selected.length + marker.length;
      textarea.setSelectionRange(cursor, cursor);
    });
  }

  async function handleImageSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImagePreview(URL.createObjectURL(file));
    setUploading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const response = await fetch(
        `${API_URL}${apiPath(workspaceId, '/whatsapp/templates/upload-header-image')}`,
        { method: 'POST', headers: { Authorization: `Bearer ${getToken()}` }, body: formData },
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.message ?? 'Upload failed');
      setForm((f) => ({ ...f, headerImageHandle: data.handle }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed');
      setImagePreview(null);
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch(apiPath(workspaceId, '/whatsapp/templates'), {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setForm(emptyForm);
      setImagePreview(null);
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
              placeholder="e.g. order_confirmation"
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
            <span className="mb-1 block text-sm text-neutral-600">Header (optional)</span>
            <div className="flex gap-2">
              {(['NONE', 'TEXT', 'IMAGE'] as const).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, headerType: type }))}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                    form.headerType === type
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                      : 'border-neutral-300 text-neutral-600 hover:bg-neutral-50'
                  }`}
                >
                  {type === 'NONE' ? 'No header' : type === 'TEXT' ? 'Text' : 'Image'}
                </button>
              ))}
            </div>

            {form.headerType === 'TEXT' && (
              <input
                value={form.headerText}
                onChange={(e) => setForm((f) => ({ ...f, headerText: e.target.value }))}
                placeholder="Header text"
                className="mt-2 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-emerald-500"
              />
            )}

            {form.headerType === 'IMAGE' && (
              <div className="mt-2 flex items-center gap-3">
                <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-neutral-300 px-3 py-2 text-xs text-neutral-600 hover:bg-neutral-50">
                  <HugeiconsIcon icon={Image01Icon} size={16} />
                  {uploading ? 'Uploading…' : 'Choose image'}
                  <input type="file" accept="image/*" onChange={handleImageSelect} className="hidden" />
                </label>
                {imagePreview && (
                  <img src={imagePreview} alt="Header preview" className="h-12 w-12 rounded-lg object-cover" />
                )}
              </div>
            )}
          </div>

          <div className="col-span-2">
            <span className="mb-1 block text-sm text-neutral-600">Body text</span>
            <div className="mb-1 flex gap-1">
              <button
                type="button"
                onClick={() => wrapSelection('*')}
                title="Bold"
                className="rounded border border-neutral-300 p-1.5 text-neutral-600 hover:bg-neutral-50"
              >
                <HugeiconsIcon icon={TextBoldIcon} size={16} />
              </button>
              <button
                type="button"
                onClick={() => wrapSelection('_')}
                title="Italic"
                className="rounded border border-neutral-300 p-1.5 text-neutral-600 hover:bg-neutral-50"
              >
                <HugeiconsIcon icon={TextItalicIcon} size={16} />
              </button>
              <button
                type="button"
                onClick={() => wrapSelection('~')}
                title="Strikethrough"
                className="rounded border border-neutral-300 p-1.5 text-neutral-600 hover:bg-neutral-50"
              >
                <HugeiconsIcon icon={TextStrikethroughIcon} size={16} />
              </button>
            </div>
            <textarea
              ref={bodyRef}
              required
              rows={4}
              value={form.bodyText}
              onChange={(e) => setForm((f) => ({ ...f, bodyText: e.target.value }))}
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 outline-none focus:border-emerald-500"
            />
            <p className="mt-1 text-xs text-neutral-400">
              Select text and click a formatting button — WhatsApp renders *bold*, _italic_ and ~strikethrough~.
            </p>
          </div>

          {error && <p className="col-span-2 text-sm text-red-600">{error}</p>}
          <button
            type="submit"
            disabled={uploading}
            className="col-span-2 rounded-lg bg-emerald-600 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            Submit for approval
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
                  {t.headerType !== 'NONE' && ` · ${t.headerType.toLowerCase()} header`}
                </p>
              </div>
              <button onClick={() => handleDelete(t.id)} className="text-neutral-400 hover:text-red-600">
                <HugeiconsIcon icon={Delete02Icon} size={18} />
              </button>
            </div>
            {t.headerText && <p className="mt-3 text-sm font-semibold text-neutral-800">{t.headerText}</p>}
            <p className="mt-1 text-sm text-neutral-600 whitespace-pre-wrap">{t.bodyText}</p>
            {t.rejectionReason && (
              <p className="mt-2 text-xs text-red-600">Rejected: {t.rejectionReason}</p>
            )}
          </div>
        ))}
        {templates.length === 0 && (
          <p className="col-span-2 py-8 text-center text-sm text-neutral-500">No templates yet.</p>
        )}
      </div>
    </div>
  );
}
