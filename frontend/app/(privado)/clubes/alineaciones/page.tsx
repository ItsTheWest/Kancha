import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { COOKIE_CLUB_ACTIVO } from '../../../../lib/cookies';
import { requerirSesion } from '../../../../lib/sesion';
import {
  obtenerAlineacionesClub,
  obtenerCategoriasClub,
  obtenerMisClubes,
  obtenerPlantillaClub,
} from '../../../acciones/clubes';
import { GestorAlineaciones } from './gestor-alineaciones';

export const metadata: Metadata = {
  title: 'Alineaciones y Formaciones | Kancha',
  description: 'Arma las alineaciones titulares, suplentes y formaciones tácticas de tus equipos.',
};

export const dynamic = 'force-dynamic';

export default async function PaginaAlineacionesClub() {
  await requerirSesion();
  const misClubes = await obtenerMisClubes();

  const cookieStore = await cookies();
  const idGuardado = cookieStore.get(COOKIE_CLUB_ACTIVO)?.value;
  const clubActivo = misClubes.find((c) => c.id === idGuardado) || misClubes[0] || null;

  if (!clubActivo) {
    redirect('/clubes/nuevo');
  }

  const [categorias, plantilla, alineaciones] = await Promise.all([
    obtenerCategoriasClub(clubActivo.id),
    obtenerPlantillaClub(clubActivo.id),
    obtenerAlineacionesClub(clubActivo.id),
  ]);

  const puedeGestionar =
    clubActivo.esPropietario ||
    clubActivo.roles.includes('Administrador') ||
    clubActivo.roles.includes('Entrenador');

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
            <h1 className="kancha-titulo-equipo fifa-mod-cabecera__titulo">Pizarra Táctica y Alineaciones</h1>
            <p className="fifa-mod-cabecera__sub">
              {clubActivo.nombre.toUpperCase()} · {clubActivo.deporte.toUpperCase()} · Esquemas, titulares y banquillo
            </p>
          </div>
        </div>

        <div className="fifa-mod-kpis">
          <div className="fifa-mod-kpi">
            <span>FORMACIONES</span>
            <strong>{alineaciones.length}</strong>
          </div>
          <div className="fifa-mod-kpi">
            <span>DISPONIBLES</span>
            <strong>{plantilla.miembros.length}</strong>
          </div>
        </div>
      </header>

      <GestorAlineaciones
        clubId={clubActivo.id}
        deporte={clubActivo.deporte}
        colorPrimario={clubActivo.colorPrimario}
        categorias={categorias}
        miembros={plantilla.miembros}
        alineacionesIniciales={alineaciones}
        puedeGestionar={puedeGestionar}
      />
    </main>
  );
}
