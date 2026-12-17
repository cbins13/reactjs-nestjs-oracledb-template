import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Layers2, LogOut, ShieldCheck } from 'lucide-react';
import { logout } from '@/app/actions/auth';
import BackendHealth from '@/components/backend-health';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getSession } from '@/lib/session';

export const metadata: Metadata = { title: 'Dashboard | Workspace' };

export default async function DashboardPage() {
  const user = await getSession();
  if (!user) redirect('/login');

  return (
    <main className="min-h-svh bg-muted/30">
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-6 py-5">
          <div className="flex items-center gap-2.5 font-semibold tracking-tight"><Layers2 className="size-5 text-primary" />Workspace</div>
          <form action={logout}><Button variant="outline" type="submit"><LogOut className="size-4" />Sign out</Button></form>
        </div>
      </header>
      <div className="mx-auto max-w-5xl space-y-8 px-6 py-12">
        <div><p className="mb-2 text-sm text-muted-foreground">Your workspace</p><h1 className="text-3xl font-semibold tracking-tight">Welcome, {user.username}.</h1><p className="mt-3 text-muted-foreground">You are signed in and ready to get started.</p></div>
        <div className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><ShieldCheck className="size-4 text-primary" />Your account</CardTitle><CardDescription>Your current access details.</CardDescription></CardHeader>
            <CardContent><dl className="space-y-4 text-sm"><div className="flex justify-between gap-4"><dt className="text-muted-foreground">Username</dt><dd className="font-medium">{user.username}</dd></div><div className="flex justify-between gap-4"><dt className="text-muted-foreground">Roles</dt><dd className="text-right font-medium">{user.roles.length ? user.roles.join(', ') : 'No roles assigned'}</dd></div></dl></CardContent>
          </Card>
          <Card><CardHeader><CardTitle>System status</CardTitle><CardDescription>Connection to your application services.</CardDescription></CardHeader><CardContent className="space-y-4">
              <BackendHealth />
              <div className="flex flex-wrap gap-4 text-sm font-medium text-primary">
                <a className="underline underline-offset-4" href="/api/docs" target="_blank" rel="noreferrer">Swagger API Docs</a>
                <a className="underline underline-offset-4" href="http://localhost:5501/em" target="_blank" rel="noreferrer">Oracle EM Express</a>
              </div>
            </CardContent></Card>
        </div>
      </div>
    </main>
  );
}
