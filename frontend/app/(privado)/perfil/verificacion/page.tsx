import { requerirSesion } from '../../../../lib/sesion';
import { obtenerPerfilCompleto } from '../../../acciones/perfil';
import { FormularioVerificacion } from './formulario-verificacion';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default async function PaginaVerificacionPerfil() {
  await requerirSesion();
  const perfilCompleto = await obtenerPerfilCompleto();

  return (
    <div
      style={{
        width: '100%',
        maxWidth: '720px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '1.25rem',
        padding: '1rem 0',
      }}
    >
      <div style={{ width: '100%', display: 'flex', justifyContent: 'flex-start' }}>
        <Link
          href="/perfil"
          className="suave"
          style={{
            fontSize: '0.85rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.35rem',
            textDecoration: 'none',
          }}
        >
          ← Volver a mi perfil
        </Link>
      </div>

      <FormularioVerificacion perfilCompleto={perfilCompleto} />
    </div>
  );
}
