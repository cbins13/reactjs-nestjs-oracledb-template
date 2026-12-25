import type { ReactNode } from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { BrandIcon, SignOutIcon } from '@/lib/icons';
import { logout } from '@/app/actions/auth';
import { AdminNav, type NavItem, type NavLink } from '@/components/admin/admin-nav';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ThemeToggle } from '@/components/theme/theme-toggle';
import { Button } from '@/components/ui/button';
import { Toaster } from '@/components/ui/toaster';
import { apiOrThrow } from '@/lib/api';
import { initials } from '@/lib/format';
import { can } from '@/lib/permissions';
import { getSession } from '@/lib/session';
import type { Profile } from '@/lib/types';

export default async function WorkspaceLayout({ children }: { children: ReactNode }) {
  const session = await getSession();
  if (!session) redirect('/login');
  const profile = await apiOrThrow<Profile>('/auth/me/profile');

  const healthServicesLinks: NavLink[] = [];
  if (can(session, 'hsu.admin.view'))
    healthServicesLinks.push({ href: '/health-services-unit/admin', label: 'Admin' });
  if (can(session, 'hsu.directory.view'))
    healthServicesLinks.push({ href: '/health-services-unit/doctors-list', label: 'Doctors List' });
  if (can(session, 'hsu.reports.view'))
    healthServicesLinks.push({ href: '/health-services-unit/reports', label: 'Reports' });
  if (can(session, 'hsu.content.manage'))
    healthServicesLinks.push({ href: '/health-services-unit/content-admin', label: 'Content Admin' });

  const guidanceLinks: NavLink[] = [];
  if (can(session, 'guidance.students.search', 'guidance.basic-information.view'))
    guidanceLinks.push({ href: '/guidance-office/basic-information', label: 'Basic Information' });
  if (can(session, 'guidance.students.search', 'guidance.comments.view'))
    guidanceLinks.push({ href: '/guidance-office/comments', label: 'Comments' });
  if (can(session, 'guidance.students.search', 'guidance.referrals.view'))
    guidanceLinks.push({ href: '/guidance-office/referrals', label: 'Referrals' });
  if (can(session, 'guidance.reports.view'))
    guidanceLinks.push({ href: '/guidance-office/reports', label: 'Reports' });

  const items: NavItem[] = [
    { href: '/admin', label: 'Overview', icon: 'overview' },
    ...(can(session, 'users.manage') ? [{ href: '/admin/users', label: 'Users', icon: 'users' } as NavItem] : []),
    ...(can(session, 'employees.view') ? [{ href: '/admin/employees', label: 'Employee records', icon: 'employees' } as NavItem] : []),
    ...(healthServicesLinks.length ? [{
      label: 'Health Services Unit', icon: 'healthServices', children: healthServicesLinks,
    } as const] : []),
    ...(guidanceLinks.length ? [{
      label: 'Guidance Office', icon: 'guidance', children: guidanceLinks,
    } as const] : []),
    ...(can(session, 'roles.manage') ? [{ href: '/admin/roles', label: 'Roles & permissions', icon: 'roles' } as NavItem] : []),
    ...(can(session, 'audits.view') ? [{ href: '/admin/audits', label: 'Audit log', icon: 'audits' } as NavItem] : []),
    { href: '/admin/profile', label: 'My profile', icon: 'profile' },
  ];

  return (
    <div className="grid min-h-svh bg-muted/40 md:grid-cols-[250px_1fr]">
      <aside className="flex flex-col gap-6 border-b bg-background p-4 md:sticky md:top-0 md:h-svh md:border-r md:border-b-0">
        <Link href="/admin" className="flex items-center gap-2.5 px-2 pt-1 font-semibold tracking-tight">
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs"><BrandIcon className="size-4" /></span>Workspace
        </Link>
        <AdminNav items={items} />
        <div className="mt-auto flex items-center gap-3 border-t pt-4">
          <Avatar>
            {profile.avatar && <AvatarImage src={profile.avatar} alt="" />}
            <AvatarFallback>{initials(profile.displayname || profile.username)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{profile.displayname}</p>
            <p className="truncate text-xs text-muted-foreground">@{profile.username}</p>
          </div>
          <ThemeToggle />
          <form action={logout}>
            <Button type="submit" variant="ghost" size="icon" aria-label="Sign out"><SignOutIcon className="size-4" /></Button>
          </form>
        </div>
      </aside>
      <main className="min-w-0 px-6 py-8 md:px-10">
        <div className="mx-auto max-w-6xl space-y-6">{children}</div>
      </main>
      <Toaster />
    </div>
  );
}
