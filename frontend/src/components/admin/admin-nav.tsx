'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ClipboardList, KeyRound, LayoutDashboard, UserCog, Users, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

const ICONS: Record<string, LucideIcon> = {
  overview: LayoutDashboard,
  users: Users,
  roles: KeyRound,
  audits: ClipboardList,
  profile: UserCog,
};

export type NavItem = { href: string; label: string; icon: keyof typeof ICONS };

export function AdminNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin" className="flex flex-col gap-1">
      {items.map((item) => {
        const active = item.href === '/admin' ? pathname === '/admin' : pathname.startsWith(item.href);
        const Icon = ICONS[item.icon];
        return (
          <Link key={item.href} href={item.href} aria-current={active ? 'page' : undefined}
            className={cn('flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
              active ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted hover:text-foreground')}>
            <Icon className="size-4" />{item.label}
          </Link>
        );
      })}
    </nav>
  );
}
