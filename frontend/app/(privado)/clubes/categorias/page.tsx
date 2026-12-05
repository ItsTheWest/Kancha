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
import { GestorCategorias } from './gestor-categorias';

export const metadata: Metadata = {
  title: 'Categorías del club | Kancha',
  description: 'Organiza los equipos y categorías deportivas de tu club.',
};

export const dynamic = 'force-dynamic';

export default async function PaginaCategoriasClub() {
  await requerirSesion();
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

  return (
    <main className="kancha-fifa-hub fifa-form-recto">
      <GestorCategorias
        clubId={clubActivo.id}
        categoriasIniciales={categorias}
        miembros={plantilla.miembros}
        puedeGestionar={puedeGestionar}
      />
    </main>
  );
}
