'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'motion/react';
import { spring } from '@/lib/motion';
import { AuditIcon, EmployeesIcon, OverviewIcon, ProfileIcon, RolesIcon, UsersIcon, type LucideIcon } from '@/lib/icons';
import { cn } from '@/lib/utils';

const ICONS: Record<string, LucideIcon> = {
  overview: OverviewIcon,
  users: UsersIcon,
  employees: EmployeesIcon,
  roles: RolesIcon,
  audits: AuditIcon,
  profile: ProfileIcon,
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
            className={cn('relative flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
              active ? 'text-primary' : 'text-muted-foreground hover:bg-muted hover:text-foreground')}>
            {active && <motion.span layoutId="admin-nav-active" transition={spring} className="absolute inset-0 rounded-lg bg-primary/10" />}
            <Icon className="relative size-4" /><span className="relative">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
