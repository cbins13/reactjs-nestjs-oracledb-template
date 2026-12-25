'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'motion/react';
import { HeartPulse } from 'lucide-react';
import { spring } from '@/lib/motion';
import { AuditIcon, ChevronDownIcon, EmployeesIcon, GuidanceIcon, OverviewIcon, ProfileIcon, RolesIcon, UsersIcon } from '@/lib/icons';
import { cn } from '@/lib/utils';

const ICONS = {
  overview: OverviewIcon,
  users: UsersIcon,
  employees: EmployeesIcon,
  roles: RolesIcon,
  audits: AuditIcon,
  profile: ProfileIcon,
  healthServices: HeartPulse,
  guidance: GuidanceIcon,
};

export type NavLink = { href: string; label: string; icon?: keyof typeof ICONS };
export type NavItem = NavLink | {
  label: string;
  icon: keyof typeof ICONS;
  children: NavLink[];
};

function isActive(pathname: string, href: string) {
  return pathname === href || (href !== '/admin' && pathname.startsWith(href + '/'));
}

const itemClass = 'relative flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors';

function AdminNavLink({ item, pathname }: { item: NavLink; pathname: string }) {
  const active = isActive(pathname, item.href);
  const Icon = item.icon && ICONS[item.icon];
  return (
    <Link href={item.href} aria-current={active ? 'page' : undefined}
      className={cn(itemClass, active ? 'text-primary' : 'text-muted-foreground hover:bg-muted hover:text-foreground')}>
      {active && <motion.span layoutId="admin-nav-active" transition={spring} className="absolute inset-0 rounded-lg bg-primary/10" />}
      {Icon && <Icon className="relative size-4" aria-hidden="true" />}
      <span className="relative">{item.label}</span>
    </Link>
  );
}

export function AdminNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin" className="flex min-h-0 flex-col gap-1 md:overflow-y-auto">
      {items.map((item) => {
        if ('href' in item) {
          return <AdminNavLink key={item.href} item={item} pathname={pathname} />;
        }

        const active = item.children.some((child) => isActive(pathname, child.href));
        const Icon = ICONS[item.icon];
        return (
          <details key={item.label} open={active} className="group">
            <summary className={cn(itemClass, 'cursor-pointer list-none [&::-webkit-details-marker]:hidden',
              active ? 'text-primary hover:bg-muted' : 'text-muted-foreground hover:bg-muted hover:text-foreground')}>
              <Icon className="size-4" aria-hidden="true" />
              <span>{item.label}</span>
              <ChevronDownIcon className="ml-auto size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="mt-1 ml-5 flex flex-col gap-1 border-l pl-2">
              {item.children.map((child) => (
                <AdminNavLink key={child.href} item={child} pathname={pathname} />
              ))}
            </div>
          </details>
        );
      })}
    </nav>
  );
}
