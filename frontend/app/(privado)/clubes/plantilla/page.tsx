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

export default async function PaginaPlantillaClub({
  searchParams,
}: {
  searchParams: Promise<{ categoria?: string }>;
}) {
  await requerirSesion();
  const { categoria } = await searchParams;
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

  const categoriaInicial =
    categoria && categorias.some((c) => c.id === categoria) ? categoria : undefined;

  return (
    <main className="kancha-fifa-hub fifa-form-recto">
      <GestorPlantilla
        clubId={clubActivo.id}
        deporte={clubActivo.deporte}
        categorias={categorias}
        miembrosIniciales={plantilla.miembros}
        rolesDisponibles={plantilla.rolesDisponibles}
        puedeGestionar={puedeGestionar}
        categoriaInicial={categoriaInicial}
      />
    </main>
  );
}
