import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { COOKIE_CLUB_ACTIVO } from '../../../lib/cookies';
import { requerirSesion } from '../../../lib/sesion';
import { obtenerMisClubes } from '../../acciones/clubes';
import { obtenerTorneosClub } from '../../acciones/torneos';
import { GestorTorneos } from './gestor-torneos';

export const metadata: Metadata = {
  title: 'Torneos | Kancha',
  description: 'Organiza torneos, inscribe equipos del sistema o temporales y consulta tablas y llaves.',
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
  if (!clubActivo) redirect('/clubes/nuevo');

  const torneos = await obtenerTorneosClub(clubActivo.id);
  const puedeCrear =
    clubActivo.esPropietario || clubActivo.roles.some((r) => r === 'Administrador' || r === 'Entrenador');

  return (
    <main className="kancha-hub kancha-form-recto">
      <GestorTorneos
        clubId={clubActivo.id}
        clubNombre={clubActivo.nombre}
        deporteClub={clubActivo.deporte}
        puedeCrear={puedeCrear}
        torneosIniciales={torneos}
        tabDestino={tab}
      />
    </main>
  );
}
