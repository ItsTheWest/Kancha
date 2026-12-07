import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { COOKIE_CLUB_ACTIVO } from '../../../../lib/cookies';
import { requerirSesion } from '../../../../lib/sesion';
import { obtenerCategoriasClub, obtenerMisClubes, obtenerPlantillaClub } from '../../../acciones/clubes';
import {
  obtenerConceptosClub,
  obtenerCuentasCobro,
  obtenerGastosClub,
  obtenerResumenTasas,
} from '../../../acciones/pagos';
import { GestorConceptos, type PestanaConceptos } from './gestor-conceptos';

export const metadata: Metadata = {
  title: 'Conceptos de pagos | Kancha',
  description: 'Define qué cobra tu club, cada cuánto, en qué moneda y con qué tasa.',
};

export const dynamic = 'force-dynamic';

const PESTANAS: PestanaConceptos[] = ['generales', 'jugadores', 'gastos', 'cobro'];

export default async function PaginaConceptos({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requerirSesion();
  const { tab } = await searchParams;
  const misClubes = await obtenerMisClubes();

  const cookieStore = await cookies();
  const idGuardado = cookieStore.get(COOKIE_CLUB_ACTIVO)?.value;
  const clubActivo = misClubes.find((c) => c.id === idGuardado) || misClubes[0] || null;
  if (!clubActivo) redirect('/clubes/nuevo');

  const puedeGestionar =
    clubActivo.esPropietario || clubActivo.roles.some((r) => r === 'Administrador' || r === 'Tesorero');
  if (!puedeGestionar) redirect('/');

  const [conceptos, tasas, cuentas, gastos, categorias, plantilla] = await Promise.all([
    obtenerConceptosClub(clubActivo.id),
    obtenerResumenTasas(clubActivo.id),
    obtenerCuentasCobro(clubActivo.id),
    obtenerGastosClub(clubActivo.id, { porPagina: 10 }),
    obtenerCategoriasClub(clubActivo.id),
    obtenerPlantillaClub(clubActivo.id),
  ]);
  const jugadores = plantilla.miembros.filter((m) => m.estado === 'activo' && m.roles.includes('Jugador'));

  return (
    <main className="kancha-hub kancha-form-recto">
      <GestorConceptos
        clubId={clubActivo.id}
        pestanaInicial={PESTANAS.includes(tab as PestanaConceptos) ? (tab as PestanaConceptos) : 'generales'}
        conceptosIniciales={conceptos}
        tasasIniciales={tasas}
        cuentasIniciales={cuentas}
        gastosIniciales={gastos}
        categorias={categorias}
        jugadores={jugadores}
      />
    </main>
  );
}
