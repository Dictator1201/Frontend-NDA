import { redirect } from 'next/navigation';
import { SessionProvider } from '@arth/hooks';
import { getServerSession } from '@/lib/server/session';
import SettingsShell from './SettingsShell';

export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession();
  if (!session) redirect('/login');

  return (
    <SessionProvider initialSession={session}>
      <SettingsShell>
        {children}
      </SettingsShell>
    </SessionProvider>
  );
}
