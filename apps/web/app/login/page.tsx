import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getServerSession } from '@/lib/server/session';
import LoginForm from './LoginForm';

export const metadata: Metadata = {
  title: 'Sign In — Arth',
};

export default async function LoginPage() {
  const session = await getServerSession();
  if (session) redirect('/dashboard/portfolio');
  return <LoginForm />;
}
