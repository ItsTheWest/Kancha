import { requerirSesion } from '../../../../lib/sesion';
import { obtenerPerfilCompleto } from '../../../acciones/perfil';
import { FormularioVerificacion } from './formulario-verificacion';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default async function PaginaVerificacionPerfil() {
  await requerirSesion();
  const perfilCompleto = await obtenerPerfilCompleto();

  return (
    <main className="kancha-hub kancha-form-recto" style={{ maxWidth: '64rem', margin: '0 auto' }}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="kancha-etiqueta">IDENTIDAD DEPORTIVA</span>
          <h1 className="kancha-titulo-equipo mt-1 mb-0 text-[1.6rem]">VERIFICACIÓN DE IDENTIDAD</h1>
        </div>
        <Link href="/perfil" className="kancha-btn-inline" style={{ textDecoration: 'none' }}>
          ← Volver a mi perfil
        </Link>
      </div>

      <FormularioVerificacion perfilCompleto={perfilCompleto} />
    </main>
  );
}
