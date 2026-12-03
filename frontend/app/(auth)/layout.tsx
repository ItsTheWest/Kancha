import type { ReactNode } from 'react';
import AuthShell from '@/components/auth/AuthShell';
import './auth.css';

export default function AuthLayout({ children }: { children: ReactNode }) {
  return <AuthShell>{children}</AuthShell>;
}
