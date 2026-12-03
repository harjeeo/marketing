'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  DashboardSquare01Icon,
  WhatsappBusinessIcon,
  Note01Icon,
  Contact01Icon,
  Megaphone01Icon,
  MessageMultiple01Icon,
  ChartLineData01Icon,
  Settings01Icon,
  Logout01Icon,
} from '@hugeicons/core-free-icons';
import { clearToken } from '@/lib/api';

const navItems = [
  { label: 'Dashboard', href: '/dashboard', icon: DashboardSquare01Icon },
  { label: 'WhatsApp Accounts', href: '/whatsapp/accounts', icon: WhatsappBusinessIcon },
  { label: 'Templates', href: '/whatsapp/templates', icon: Note01Icon },
  { label: 'Contacts', href: '/whatsapp/contacts', icon: Contact01Icon },
  { label: 'Campaigns', href: '/whatsapp/campaigns', icon: Megaphone01Icon },
  { label: 'Inbox', href: '/whatsapp/inbox', icon: MessageMultiple01Icon },
  { label: 'Analytics', href: '/whatsapp/analytics', icon: ChartLineData01Icon },
  { label: 'Settings', href: '/settings', icon: Settings01Icon },
];

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();

  function handleLogout() {
    clearToken();
    router.push('/login');
  }

  return (
    <aside className="flex h-screen w-64 flex-col border-r border-neutral-200 bg-white">
      <div className="px-6 py-5">
        <span className="text-lg font-semibold text-neutral-900">Marketing Suite</span>
      </div>

      <nav className="flex-1 space-y-1 px-3">
        {navItems.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                active
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
              }`}
            >
              <HugeiconsIcon icon={item.icon} size={20} strokeWidth={1.5} />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-neutral-200 px-3 py-4">
        <button
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900"
        >
          <HugeiconsIcon icon={Logout01Icon} size={20} strokeWidth={1.5} />
          Logout
        </button>
      </div>
    </aside>
  );
}
