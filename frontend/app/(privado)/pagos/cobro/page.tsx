import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { COOKIE_CLUB_ACTIVO } from '../../../../lib/cookies';
import { requerirSesion } from '../../../../lib/sesion';
import { obtenerMisClubes } from '../../../acciones/clubes';
import { obtenerCuentasCobro, obtenerEstadisticasPagos, obtenerResumenTasas } from '../../../acciones/pagos';
import { GestorCobro } from './gestor-cobro';

export const metadata: Metadata = {
  title: 'Cuentas y tasas | Kancha',
  description: 'Moneda de cobro, tasa de cambio y cuentas donde los jugadores pagan.',
};

export const dynamic = 'force-dynamic';

export default async function PaginaCobro() {
  await requerirSesion();
  const misClubes = await obtenerMisClubes();

  const cookieStore = await cookies();
  const idGuardado = cookieStore.get(COOKIE_CLUB_ACTIVO)?.value;
  const clubActivo = misClubes.find((c) => c.id === idGuardado) || misClubes[0] || null;
  if (!clubActivo) redirect('/clubes/nuevo');

  const puedeGestionar =
    clubActivo.esPropietario || clubActivo.roles.some((r) => r === 'Administrador' || r === 'Tesorero');
  if (!puedeGestionar) redirect('/');

  const [tasas, cuentas, estadisticas] = await Promise.all([
    obtenerResumenTasas(clubActivo.id),
    obtenerCuentasCobro(clubActivo.id),
    obtenerEstadisticasPagos(clubActivo.id),
  ]);

  return (
    <main className="kancha-hub kancha-form-recto">
      <GestorCobro
        clubId={clubActivo.id}
        tasasIniciales={tasas}
        cuentasIniciales={cuentas}
        hayCargosAbiertos={(estadisticas?.porCobrar ?? 0) > 0}
      />
    </main>
  );
}
