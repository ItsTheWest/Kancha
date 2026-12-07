import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { COOKIE_CLUB_ACTIVO } from '../../../../lib/cookies';
import { requerirSesion } from '../../../../lib/sesion';
import { obtenerCategoriasClub, obtenerMisClubes } from '../../../acciones/clubes';
import { obtenerCarpetasClub } from '../../../acciones/archivos';
import { ExploradorArchivos } from './explorador-archivos';

export const metadata: Metadata = {
  title: 'Archivos del club | Kancha',
  description: 'Documentos y comprobantes de pago de cada jugador, organizados en carpetas.',
};

export const dynamic = 'force-dynamic';

export default async function PaginaArchivosClub() {
  await requerirSesion();
  const misClubes = await obtenerMisClubes();

  const cookieStore = await cookies();
  const idGuardado = cookieStore.get(COOKIE_CLUB_ACTIVO)?.value;
  const clubActivo = misClubes.find((c) => c.id === idGuardado) || misClubes[0] || null;

  if (!clubActivo) redirect('/clubes/nuevo');

  const puedeGestionar =
    clubActivo.esPropietario ||
    clubActivo.roles.some((r) => ['Administrador', 'Entrenador', 'Tesorero'].includes(r));

  // Las carpetas contienen documentos de identidad y pagos: solo gestores.
  if (!puedeGestionar) redirect('/clubes/plantilla');

  const [carpetas, categorias] = await Promise.all([
    obtenerCarpetasClub(clubActivo.id),
    obtenerCategoriasClub(clubActivo.id),
  ]);

  return (
    <main className="kancha-hub kancha-form-recto">
      <ExploradorArchivos clubId={clubActivo.id} carpetasIniciales={carpetas} categorias={categorias} />
    </main>
  );
}
