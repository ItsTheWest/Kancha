import type { Metadata } from 'next';
import FormRegistro from '@/components/auth/FormRegistro';

export const metadata: Metadata = { title: 'Crear cuenta · Kancha' };

export default function PaginaRegistro() {
  return <FormRegistro />;
}
