'use client';

import { useEffect, useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Delete02Icon } from '@hugeicons/core-free-icons';
import { apiFetch, apiPath, getWorkspaceId, ApiError } from '@/lib/api';

interface WhatsappAccount {
  id: string;
  displayName: string;
  phoneNumber: string;
  status: string;
}

export default function WhatsappAccountsPage() {
  const workspaceId = getWorkspaceId()!;
  const [accounts, setAccounts] = useState<WhatsappAccount[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    displayName: '',
    phoneNumber: '',
    phoneNumberId: '',
    wabaId: '',
    accessToken: '',
  });

  function load() {
    apiFetch<WhatsappAccount[]>(apiPath(workspaceId, '/whatsapp/accounts')).then(setAccounts);
  }

  useEffect(load, [workspaceId]);

  function update(field: keyof typeof form) {
    return (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm((f) => ({ ...f, [field]: e.target.value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch(apiPath(workspaceId, '/whatsapp/accounts'), {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setForm({ displayName: '', phoneNumber: '', phoneNumberId: '', wabaId: '', accessToken: '' });
      setShowForm(false);
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong');
    }
  }

  async function handleDelete(id: string) {
    await apiFetch(apiPath(workspaceId, `/whatsapp/accounts/${id}`), { method: 'DELETE' });
    load();
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-neutral-900">WhatsApp Accounts</h1>
          <p className="mt-1 text-sm text-neutral-500">
            Connect a WhatsApp Business Cloud API phone number
          </p>
        </div>
        <button
          onClick={() => setShowForm((s) => !s)}
          className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
        >
          {showForm ? 'Cancel' : 'Connect account'}
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="mt-6 grid grid-cols-2 gap-4 rounded-xl border border-neutral-200 bg-white p-6"
        >
          <Input label="Display name" value={form.displayName} onChange={update('displayName')} />
          <Input label="Phone number" value={form.phoneNumber} onChange={update('phoneNumber')} />
          <Input
            label="Phone Number ID (Meta)"
            value={form.phoneNumberId}
            onChange={update('phoneNumberId')}
          />
          <Input label="WABA ID" value={form.wabaId} onChange={update('wabaId')} />
          <div className="col-span-2">
            <Input
              label="Access token"
              value={form.accessToken}
              onChange={update('accessToken')}
              type="password"
            />
          </div>
          {error && <p className="col-span-2 text-sm text-red-600">{error}</p>}
          <button
            type="submit"
            className="col-span-2 rounded-lg bg-emerald-600 py-2 text-sm font-medium text-white hover:bg-emerald-700"
          >
            Save account
          </button>
        </form>
      )}

      <div className="mt-6 overflow-hidden rounded-xl border border-neutral-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 text-left text-neutral-500">
            <tr>
              <th className="px-6 py-3 font-medium">Display name</th>
              <th className="px-6 py-3 font-medium">Phone</th>
              <th className="px-6 py-3 font-medium">Status</th>
              <th className="px-6 py-3"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {accounts.map((a) => (
              <tr key={a.id}>
                <td className="px-6 py-3 text-neutral-800">{a.displayName}</td>
                <td className="px-6 py-3 text-neutral-600">{a.phoneNumber}</td>
                <td className="px-6 py-3">
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-700">
                    {a.status}
                  </span>
                </td>
                <td className="px-6 py-3 text-right">
                  <button onClick={() => handleDelete(a.id)} className="text-neutral-400 hover:text-red-600">
                    <HugeiconsIcon icon={Delete02Icon} size={18} />
                  </button>
                </td>
              </tr>
            ))}
            {accounts.length === 0 && (
              <tr>
                <td colSpan={4} className="px-6 py-8 text-center text-neutral-500">
                  No accounts connected yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Input({
  label,
  ...props
}: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-neutral-600">{label}</span>
      <input
        required
        {...props}
        className="w-full rounded-lg border border-neutral-300 px-3 py-2 outline-none focus:border-emerald-500"
      />
    </label>
  );
}
