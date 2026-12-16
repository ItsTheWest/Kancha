import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { COOKIE_CLUB_ACTIVO } from '../../../../lib/cookies';
import { requerirSesion } from '../../../../lib/sesion';
import { obtenerMisClubes } from '../../../acciones/clubes';
import { obtenerTorneoDetalle } from '../../../acciones/torneos';
import { VistaTorneo, type PestanaTorneo } from './vista-torneo';

export const metadata: Metadata = {
  title: 'Detalle de torneo | Kancha',
  description: 'Configuración, participantes, tablas de clasificación, fixture y llaves del torneo.',
};

export const dynamic = 'force-dynamic';

const PESTANAS: PestanaTorneo[] = ['resumen', 'equipos', 'tabla', 'llaves', 'fixture'];

export default async function PaginaDetalleTorneo({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  await requerirSesion();
  const { id } = await params;
  const { tab } = await searchParams;

  const misClubes = await obtenerMisClubes();
  const cookieStore = await cookies();
  const idGuardado = cookieStore.get(COOKIE_CLUB_ACTIVO)?.value;
  const clubActivo = misClubes.find((c) => c.id === idGuardado) || misClubes[0] || null;
  if (!clubActivo) redirect('/clubes/nuevo');

  const res = await obtenerTorneoDetalle(clubActivo.id, id);
  if (!res.ok) redirect('/torneos');

  const pestanaInicial: PestanaTorneo = PESTANAS.includes(tab as PestanaTorneo)
    ? (tab as PestanaTorneo)
    : 'resumen';

  return (
    <main className="kancha-hub kancha-form-recto">
      <VistaTorneo
        clubId={clubActivo.id}
        deporteClub={clubActivo.deporte}
        torneoInicial={res.datos}
        pestanaInicial={pestanaInicial}
      />
    </main>
  );
}
