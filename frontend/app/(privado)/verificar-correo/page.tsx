import { redirect } from 'next/navigation';
import { requerirSesion } from '../../../lib/sesion';
import { FormularioVerificarCorreo } from './formulario';

export const dynamic = 'force-dynamic';

export default async function VerificarCorreoPage() {
  const perfil = await requerirSesion();

  if (perfil.correoVerificadoEn) {
    redirect('/');
  }

  return (
    <main style={{ width: '100%' }}>
      <h1 style={{ fontSize: '1.85rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '-0.01em' }}>
        Verifica tu correo
      </h1>
      <p className="sub">Verificación de seguridad para activar tu cuenta</p>
      <FormularioVerificarCorreo correo={perfil.correo} />
    </main>
  );
}
