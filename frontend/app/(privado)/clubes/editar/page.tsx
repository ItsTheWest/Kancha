import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { COOKIE_CLUB_ACTIVO } from '../../../../lib/cookies';
import { requerirSesion } from '../../../../lib/sesion';
import { obtenerMisClubes } from '../../../acciones/clubes';
import { FormularioEditarClub } from './formulario-editar';

export const metadata: Metadata = {
  title: 'Mi Club y Colores | Kancha',
  description: 'Edita los datos de tu club deportivo, actualiza su escudo y ajusta la paleta de colores institucional.',
};

export const dynamic = 'force-dynamic';

export default async function PaginaEditarClub() {
  await requerirSesion();
  const misClubes = await obtenerMisClubes();

  const cookieStore = await cookies();
  const idGuardado = cookieStore.get(COOKIE_CLUB_ACTIVO)?.value;

  const clubActivo =
    misClubes.find((c) => c.id === idGuardado) ||
    misClubes.find((c) => c.esPropietario) ||
    misClubes[0] ||
    null;

  if (!clubActivo) {
    redirect('/clubes/nuevo');
  }

  return (
    <main className="kancha-fifa-hub">
      <header className="fifa-mod-cabecera">
        <div className="fifa-mod-cabecera__izq">
          {clubActivo.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={clubActivo.logoUrl} alt="" className="fifa-mod-cabecera__logo" />
          ) : (
            <span
              className="fifa-mod-cabecera__inicial"
              style={{ background: clubActivo.colorPrimario || 'var(--ok)' }}
            >
              {clubActivo.nombre.slice(0, 1).toUpperCase()}
            </span>
          )}
          <div>
            <h1 className="kancha-titulo-equipo fifa-mod-cabecera__titulo">Mi Club e Identidad</h1>
            <p className="fifa-mod-cabecera__sub">
              {clubActivo.nombre.toUpperCase()} · {clubActivo.deporte.toUpperCase()} · Escudo, disciplina y colores del club
            </p>
          </div>
        </div>

        <div className="fifa-mod-kpis">
          <div className="fifa-mod-kpi">
            <span>ROL</span>
            <strong>{clubActivo.esPropietario ? 'PROPIETARIO' : 'MIEMBRO'}</strong>
          </div>
          <div className="fifa-mod-kpi">
            <span>DEPORTE</span>
            <strong>{clubActivo.deporte.toUpperCase()}</strong>
          </div>
        </div>
      </header>

      <FormularioEditarClub club={clubActivo} />
    </main>
  );
}
