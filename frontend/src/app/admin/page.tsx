import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, ClipboardList, KeyRound, UserCog, Users, type LucideIcon } from 'lucide-react';
import BackendHealth from '@/components/backend-health';
import { PageHeader } from '@/components/admin/page-header';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { can } from '@/lib/permissions';
import { getSession } from '@/lib/session';

export const metadata: Metadata = { title: 'Overview | Workspace' };

export default async function AdminHome() {
  const session = (await getSession())!;
  const links: { href: string; title: string; text: string; icon: LucideIcon; show: boolean }[] = [
    { href: '/admin/users', title: 'Users', text: 'Create accounts, change status and assign roles.', icon: Users, show: can(session, 'users.manage') },
    { href: '/admin/roles', title: 'Roles & permissions', text: 'Decide what each role is allowed to do.', icon: KeyRound, show: can(session, 'roles.manage') },
    { href: '/admin/audits', title: 'Audit log', text: 'Review sign-ins and every change made.', icon: ClipboardList, show: can(session, 'audits.view') },
    { href: '/admin/profile', title: 'My profile', text: 'Update your details and password.', icon: UserCog, show: true },
  ];
  return (
    <>
      <PageHeader title={`Welcome, ${session.username}`} description="Manage access and keep track of what changes in your workspace." />
      <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        Your roles:
        {session.roles.length ? session.roles.map((r) => <Badge key={r} variant="secondary">{r}</Badge>) : <span>none assigned</span>}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {links.filter((l) => l.show).map(({ href, title, text, icon: Icon }) => (
          <Link key={href} href={href} className="group rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
            <Card className="h-full transition-colors group-hover:bg-muted/40">
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><Icon className="size-4 text-primary" />{title}
                  <ArrowRight className="ml-auto size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" /></CardTitle>
                <CardDescription>{text}</CardDescription>
              </CardHeader>
            </Card>
          </Link>
        ))}
      </div>
      <Card>
        <CardHeader><CardTitle>System status</CardTitle><CardDescription>Connection to your application services.</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <BackendHealth />
          <a className="text-sm font-medium text-primary underline underline-offset-4" href="/api/docs" target="_blank" rel="noreferrer">Swagger API Docs</a>
        </CardContent>
      </Card>
    </>
  );
}
