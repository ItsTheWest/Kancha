import type { Metadata } from 'next';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { COOKIE_CLUB_ACTIVO } from '../../../lib/cookies';
import { requerirSesion } from '../../../lib/sesion';
import { obtenerCategoriasClub, obtenerMisClubes, obtenerPlantillaClub } from '../../acciones/clubes';
import { IconoCategorias, IconoPlantilla, IconoTrofeo } from '../../componentes/deporte/iconos-deporte';

export const metadata: Metadata = {
  title: 'Torneo | Kancha',
  description: 'Módulo de competencias, fixture y tabla de posiciones.',
};

export const dynamic = 'force-dynamic';

export default async function TorneosPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  await requerirSesion();
  const { tab } = await searchParams;
  const misClubes = await obtenerMisClubes();
  const cookieStore = await cookies();
  const idGuardado = cookieStore.get(COOKIE_CLUB_ACTIVO)?.value;
  const clubActivo = misClubes.find((c) => c.id === idGuardado) || misClubes[0] || null;

  const [categorias, plantilla] = clubActivo
    ? await Promise.all([
        obtenerCategoriasClub(clubActivo.id),
        obtenerPlantillaClub(clubActivo.id),
      ])
    : [[], { miembros: [], rolesDisponibles: [] }];

  const jugadoresVerificados = plantilla.miembros.filter((m) => m.verificado).length;
  const tabActual = tab === 'fixture' ? 'FIXTURE' : tab === 'tabla' ? 'TABLA DE POSICIONES' : 'COMPETENCIAS';

  return (
    <main className="kancha-hub">
      <div className="kancha-seccion-cabecera">
        <div>
          <span className="kancha-etiqueta">MÓDULO DE COMPETENCIAS</span>
          <h1 className="kancha-titulo-equipo mt-1 mb-0 text-[2.1rem]">
            {tabActual}
          </h1>
          <p className="sub mt-1.5 mb-0">
            {clubActivo
              ? `Preparación competitiva de ${clubActivo.nombre.toUpperCase()} para ligas y copas oficiales.`
              : 'Crea o únete a un club para inscribir categorías en torneos oficiales.'}
          </p>
        </div>
      </div>

      <div className="kancha-bento-torneo">
        <div className="kancha-tile kancha-tile--destacado col-span-2">
          <div className="kancha-tile__cuerpo">
            <span className="kancha-tile__sub">PRÓXIMA TEMPORADA</span>
            <h2 className="kancha-titulo-equipo mt-1 mb-2 text-[1.65rem]">
              INSCRIPCIONES Y FIXTURES OFICIALES
            </h2>
            <p className="m-0 max-w-[38rem] text-sm opacity-90">
              {tab === 'fixture'
                ? 'Aquí verás el calendario de jornadas, canchas asignadas y convocatorias listas para saltar al campo.'
                : tab === 'tabla'
                  ? 'Aquí consultarás puntos, diferencia de goles, racha y clasificación por cada categoría.'
                  : 'Deja listas tus categorías, plantilla y alineaciones titulares para entrar directo al cuadro oficial del torneo.'}
            </p>
          </div>
          <div className="kancha-tile__arte">
            <IconoTrofeo width={54} height={54} />
          </div>
        </div>

        <Link href="/clubes/categorias" className="kancha-tile">
          <div className="kancha-tile__cuerpo">
            <span className="kancha-tile__sub">CATEGORÍAS LISTAS</span>
            <strong className="kancha-tile__dato">{categorias.length}</strong>
            <span className="kancha-tile__desc">Divisiones activas en tu club</span>
          </div>
          <div className="kancha-tile__arte">
            <IconoCategorias width={34} height={34} />
          </div>
        </Link>

        <Link href="/clubes/plantilla" className="kancha-tile">
          <div className="kancha-tile__cuerpo">
            <span className="kancha-tile__sub">PLANTILLA REGISTRADA</span>
            <strong className="kancha-tile__dato">{plantilla.miembros.length}</strong>
            <span className="kancha-tile__desc">{jugadoresVerificados} verificados oficialmente</span>
          </div>
          <div className="kancha-tile__arte">
            <IconoPlantilla width={34} height={34} />
          </div>
        </Link>
      </div>
    </main>
  );
}
