import { redirect } from 'next/navigation';
import { SessionProvider } from '@arth/hooks';
import { getServerSession } from '@/lib/server/session';
import DashboardShell from './DashboardShell';

export const dynamic = 'force-dynamic';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession();
  if (!session) redirect('/login');

  return (
    <SessionProvider initialSession={session}>
      <DashboardShell>{children}</DashboardShell>
    </SessionProvider>
  );
}
