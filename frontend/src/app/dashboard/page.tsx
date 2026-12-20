import { redirect } from 'next/navigation';

// The dashboard moved into the admin panel.
export default function DashboardPage() {
  redirect('/admin');
}
