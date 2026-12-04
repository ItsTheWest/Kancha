import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { COOKIE_CLUB_ACTIVO } from '../../../../lib/cookies';
import { requerirSesion } from '../../../../lib/sesion';
import {
  obtenerCategoriasClub,
  obtenerMisClubes,
  obtenerPlantillaClub,
} from '../../../acciones/clubes';
import { GestorPlantilla } from './gestor-plantilla';

export const metadata: Metadata = {
  title: 'Plantilla de jugadores | Kancha',
  description: 'Administra los jugadores de tu club, dorsales, categorías y códigos de vinculación.',
};

export const dynamic = 'force-dynamic';

export default async function PaginaPlantillaClub() {
  await requerirSesion();
  const misClubes = await obtenerMisClubes();

  const cookieStore = await cookies();
  const idGuardado = cookieStore.get(COOKIE_CLUB_ACTIVO)?.value;
  const clubActivo = misClubes.find((c) => c.id === idGuardado) || misClubes[0] || null;

  if (!clubActivo) {
    redirect('/clubes/nuevo');
  }

  const [categorias, plantilla] = await Promise.all([
    obtenerCategoriasClub(clubActivo.id),
    obtenerPlantillaClub(clubActivo.id),
  ]);

  const puedeGestionar =
    clubActivo.esPropietario ||
    clubActivo.roles.includes('Administrador') ||
    clubActivo.roles.includes('Entrenador');

  const vinculados = plantilla.miembros.filter((m) => m.vinculado).length;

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
            <h1 className="kancha-titulo-equipo fifa-mod-cabecera__titulo">Plantilla del Club</h1>
            <p className="fifa-mod-cabecera__sub">
              {clubActivo.nombre.toUpperCase()} · {clubActivo.deporte.toUpperCase()} · Gestión de atletas, dorsales y vinculación
            </p>
          </div>
        </div>

        <div className="fifa-mod-kpis">
          <div className="fifa-mod-kpi">
            <span>ATLETAS</span>
            <strong>{plantilla.miembros.length}</strong>
          </div>
          <div className="fifa-mod-kpi">
            <span>VINCULADOS</span>
            <strong>{vinculados}</strong>
          </div>
          <div className="fifa-mod-kpi">
            <span>DIVISIONES</span>
            <strong>{categorias.length}</strong>
          </div>
        </div>
      </header>

      <GestorPlantilla
        clubId={clubActivo.id}
        deporte={clubActivo.deporte}
        categorias={categorias}
        miembrosIniciales={plantilla.miembros}
        rolesDisponibles={plantilla.rolesDisponibles}
        puedeGestionar={puedeGestionar}
      />
    </main>
  );
}
