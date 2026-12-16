import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { COOKIE_CLUB_ACTIVO } from '../../../lib/cookies';
import { requerirSesion } from '../../../lib/sesion';
import { obtenerCategoriasClub, obtenerMisClubes } from '../../acciones/clubes';
import { obtenerConceptosClub, obtenerEstadisticasPagos, obtenerPagosClub, obtenerResumenTasas } from '../../acciones/pagos';
import { GestorPagos } from './gestor-pagos';

export const metadata: Metadata = {
  title: 'Pagos de jugadores | Kancha',
  description: 'Verifica pagos, revisa comprobantes y controla lo recaudado por tu club.',
};

export const dynamic = 'force-dynamic';

export default async function PaginaPagos() {
  await requerirSesion();
  const misClubes = await obtenerMisClubes();

  const cookieStore = await cookies();
  const idGuardado = cookieStore.get(COOKIE_CLUB_ACTIVO)?.value;
  const clubActivo = misClubes.find((c) => c.id === idGuardado) || misClubes[0] || null;
  if (!clubActivo) redirect('/clubes/nuevo');

  const puedeGestionar =
    clubActivo.esPropietario || clubActivo.roles.some((r) => r === 'Administrador' || r === 'Tesorero');
  // Dinero y comprobantes: solo administración y tesorería.
  if (!puedeGestionar) redirect('/');

  const [estadisticas, pagos, tasas, categorias, conceptos] = await Promise.all([
    obtenerEstadisticasPagos(clubActivo.id),
    obtenerPagosClub(clubActivo.id, { porPagina: 10 }),
    obtenerResumenTasas(clubActivo.id),
    obtenerCategoriasClub(clubActivo.id),
    obtenerConceptosClub(clubActivo.id),
  ]);

  return (
    <main className="kancha-hub kancha-form-recto">
      <GestorPagos
        clubId={clubActivo.id}
        estadisticasIniciales={estadisticas}
        pagosIniciales={pagos}
        tasas={tasas}
        categorias={categorias}
        conceptos={conceptos}
      />
    </main>
  );
}
