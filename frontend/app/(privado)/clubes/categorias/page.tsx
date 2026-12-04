import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { COOKIE_CLUB_ACTIVO } from '../../../../lib/cookies';
import { requerirSesion } from '../../../../lib/sesion';
import { obtenerCategoriasClub, obtenerMisClubes } from '../../../acciones/clubes';
import { GestorCategorias } from './gestor-categorias';

export const metadata: Metadata = {
  title: 'Categorías del club | Kancha',
  description: 'Organiza los equipos y categorías deportivas de tu club.',
};

export const dynamic = 'force-dynamic';

export default async function PaginaCategoriasClub() {
  await requerirSesion();
  const misClubes = await obtenerMisClubes();

  const cookieStore = await cookies();
  const idGuardado = cookieStore.get(COOKIE_CLUB_ACTIVO)?.value;
  const clubActivo = misClubes.find((c) => c.id === idGuardado) || misClubes[0] || null;

  if (!clubActivo) {
    redirect('/clubes/nuevo');
  }

  const categorias = await obtenerCategoriasClub(clubActivo.id);
  const puedeGestionar =
    clubActivo.esPropietario ||
    clubActivo.roles.includes('Administrador') ||
    clubActivo.roles.includes('Entrenador');

  const totalJugadores = categorias.reduce((acc, c) => acc + c.totalMiembros, 0);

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
            <h1 className="kancha-titulo-equipo fifa-mod-cabecera__titulo">Categorías y Divisiones</h1>
            <p className="fifa-mod-cabecera__sub">
              {clubActivo.nombre.toUpperCase()} · {clubActivo.deporte.toUpperCase()} · Estructura deportiva del club
            </p>
          </div>
        </div>

        <div className="fifa-mod-kpis">
          <div className="fifa-mod-kpi">
            <span>DIVISIONES</span>
            <strong>{categorias.length}</strong>
          </div>
          <div className="fifa-mod-kpi">
            <span>ATLETAS</span>
            <strong>{totalJugadores}</strong>
          </div>
        </div>
      </header>

      <GestorCategorias
        clubId={clubActivo.id}
        categoriasIniciales={categorias}
        puedeGestionar={puedeGestionar}
      />
    </main>
  );
}
