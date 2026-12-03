import type { Metadata } from 'next';
import FormLogin from '@/components/auth/FormLogin';

export const metadata: Metadata = { title: 'Iniciar sesión · Kancha' };

export default function PaginaLogin() {
  return <FormLogin />;
}
