import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { COOKIE_CLUB_ACTIVO } from '../../../../lib/cookies';
import { requerirSesion } from '../../../../lib/sesion';
import { obtenerMisClubes } from '../../../acciones/clubes';
import { FormularioEditarClub } from './formulario-editar';

export const metadata: Metadata = {
  title: 'Mi Club y Colores | Kancha',
  description: 'Edita los datos de tu club deportivo, actualiza su escudo y ajusta la paleta de colores institucional.',
};

export const dynamic = 'force-dynamic';

export default async function PaginaEditarClub() {
  const perfil = await requerirSesion();
  const misClubes = await obtenerMisClubes();

  const cookieStore = await cookies();
  const idGuardado = cookieStore.get(COOKIE_CLUB_ACTIVO)?.value;

  const clubActivo =
    misClubes.find((c) => c.id === idGuardado) ||
    misClubes.find((c) => c.esPropietario) ||
    misClubes[0] ||
    null;

  if (!clubActivo) {
    if (perfil.rol !== 'propietario') {
      redirect('/perfil');
    }
    redirect('/clubes/nuevo');
  }

  if (!clubActivo.esPropietario) {
    redirect('/perfil');
  }

  return (
    <main className="kancha-hub kancha-form-recto">
      <FormularioEditarClub club={clubActivo} />
    </main>
  );
}
