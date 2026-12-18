import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { COOKIE_CLUB_ACTIVO } from '../../../../lib/cookies';
import { requerirSesion } from '../../../../lib/sesion';
import { obtenerMisClubes, obtenerPlantillaClub } from '../../../acciones/clubes';
import { consultarCargosAction, obtenerConceptosClub, obtenerResumenTasas } from '../../../acciones/pagos';
import { GestorRegistroPago } from './gestor-registro-pago';

export const metadata: Metadata = {
  title: 'Registrar pago | Kancha',
  description: 'Registra pagos de jugadores por partes o por periodos completos.',
};

export const dynamic = 'force-dynamic';

export default async function PaginaRegistrarPago({
  searchParams,
}: {
  searchParams: Promise<{ jugador?: string }>;
}) {
  await requerirSesion();
  const { jugador } = await searchParams;
  const misClubes = await obtenerMisClubes();

  const cookieStore = await cookies();
  const idGuardado = cookieStore.get(COOKIE_CLUB_ACTIVO)?.value;
  const clubActivo = misClubes.find((c) => c.id === idGuardado) || misClubes[0] || null;
  if (!clubActivo) redirect('/clubes/nuevo');

  const puedeGestionar =
    clubActivo.esPropietario || clubActivo.roles.some((r) => r === 'Administrador' || r === 'Tesorero');
  if (!puedeGestionar) redirect('/');

  const [tasas, plantilla, conceptos] = await Promise.all([
    obtenerResumenTasas(clubActivo.id),
    obtenerPlantillaClub(clubActivo.id),
    obtenerConceptosClub(clubActivo.id),
  ]);

  const jugadores = plantilla.miembros.filter((m) => m.estado === 'activo' && m.roles.includes('Jugador'));
  const jugadorInicial = jugadores.find((j) => j.id === jugador)?.id ?? '';

  const cargosRes = jugadorInicial
    ? await consultarCargosAction(clubActivo.id, { miembroId: jugadorInicial, porPagina: 100 })
    : null;

  return (
    <main className="kancha-hub kancha-form-recto">
      <GestorRegistroPago
        clubId={clubActivo.id}
        jugadores={jugadores}
        conceptos={conceptos}
        tasas={tasas}
        jugadorIdInicial={jugadorInicial}
        cargosIniciales={cargosRes?.ok ? cargosRes.datos.items : []}
      />
    </main>
  );
}
