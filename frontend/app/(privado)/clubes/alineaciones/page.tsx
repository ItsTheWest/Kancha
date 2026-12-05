import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { COOKIE_CLUB_ACTIVO } from '../../../../lib/cookies';
import { requerirSesion } from '../../../../lib/sesion';
import {
  obtenerAlineacionesClub,
  obtenerCategoriasClub,
  obtenerMisClubes,
  obtenerPlantillaClub,
} from '../../../acciones/clubes';
import { GestorAlineaciones } from './gestor-alineaciones';

export const metadata: Metadata = {
  title: 'Alineaciones y Formaciones | Kancha',
  description: 'Arma las alineaciones titulares, suplentes y formaciones tácticas de tus equipos.',
};

export const dynamic = 'force-dynamic';

export default async function PaginaAlineacionesClub({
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

  const [categorias, plantilla, alineaciones] = await Promise.all([
    obtenerCategoriasClub(clubActivo.id),
    obtenerPlantillaClub(clubActivo.id),
    obtenerAlineacionesClub(clubActivo.id),
  ]);

  const puedeGestionar =
    clubActivo.esPropietario ||
    clubActivo.roles.includes('Administrador') ||
    clubActivo.roles.includes('Entrenador');

  const categoriaInicial =
    categoria && categorias.some((c) => c.id === categoria) ? categoria : undefined;

  return (
    <main className="kancha-fifa-hub fifa-form-recto">
      <GestorAlineaciones
        clubId={clubActivo.id}
        deporte={clubActivo.deporte}
        colorPrimario={clubActivo.colorPrimario}
        categorias={categorias}
        miembros={plantilla.miembros}
        alineacionesIniciales={alineaciones}
        puedeGestionar={puedeGestionar}
        categoriaInicial={categoriaInicial}
      />
    </main>
  );
}
