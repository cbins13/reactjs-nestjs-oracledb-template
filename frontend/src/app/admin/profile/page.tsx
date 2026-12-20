import type { Metadata } from 'next';
import { PageHeader } from '@/components/admin/page-header';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { apiOrThrow } from '@/lib/api';
import { formatDate, formatDateTime } from '@/lib/format';
import { can } from '@/lib/permissions';
import { getSession } from '@/lib/session';
import type { AuditRecord, Paged, Profile } from '@/lib/types';
import { PasswordForm, ProfileForm } from './profile-forms';

export const metadata: Metadata = { title: 'My profile | Workspace' };

export default async function ProfilePage() {
  const session = (await getSession())!;
  const profile = await apiOrThrow<Profile>('/auth/me/profile');
  const activity = can(session, 'audits.view')
    ? (await apiOrThrow<Paged<AuditRecord>>('/audits', { query: { userId: profile.id, limit: 8 } })).items
    : null;

  return (
    <>
      <PageHeader title="My profile" description={`Member since ${formatDate(profile.createdon)}.`} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Details</CardTitle><CardDescription>How you appear to others in the workspace.</CardDescription></CardHeader>
          <CardContent><ProfileForm profile={profile} /></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Password</CardTitle><CardDescription>Changing it signs you out everywhere else.</CardDescription></CardHeader>
          <CardContent><PasswordForm /></CardContent>
        </Card>
      </div>
      <Card>
        <CardHeader><CardTitle>Your access</CardTitle><CardDescription>Granted by your roles. Ask an administrator if something is missing.</CardDescription></CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div className="flex flex-wrap items-center gap-2"><span className="w-24 text-muted-foreground">Roles</span>
            {profile.roles.length ? profile.roles.map((r) => <Badge key={r} variant="secondary">{r}</Badge>) : <span className="text-muted-foreground">None</span>}</div>
          <div className="flex flex-wrap items-center gap-2"><span className="w-24 text-muted-foreground">Permissions</span>
            {profile.permissions.length ? profile.permissions.map((p) => <Badge key={p} variant="outline">{p}</Badge>) : <span className="text-muted-foreground">None</span>}</div>
        </CardContent>
      </Card>
      {activity && (
        <Card>
          <CardHeader><CardTitle>Recent activity</CardTitle><CardDescription>The latest actions made with your account.</CardDescription></CardHeader>
          <CardContent>
            {activity.length === 0 ? <p className="text-sm text-muted-foreground">Nothing recorded yet.</p> : (
              <Table>
                <TableHeader><TableRow><TableHead>When</TableHead><TableHead>Event</TableHead><TableHead>Record</TableHead><TableHead>IP address</TableHead></TableRow></TableHeader>
                <TableBody>
                  {activity.map((a) => (
                    <TableRow key={a.id}>
                      <TableCell className="whitespace-nowrap">{formatDateTime(a.createdon)}</TableCell>
                      <TableCell><Badge variant="outline">{a.event}</Badge></TableCell>
                      <TableCell>{a.auditableType} #{a.auditableId}</TableCell>
                      <TableCell className="text-muted-foreground">{a.ipAddress ?? '—'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}
    </>
  );
}
