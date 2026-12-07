import { redirect } from 'next/navigation';
import { requerirSesion } from '../../../lib/sesion';
import { obtenerMisClubes } from '../../acciones/clubes';

export const dynamic = 'force-dynamic';

export default async function PaginaClubes() {
  const perfil = await requerirSesion();
  const misClubes = await obtenerMisClubes();

  const puedeGestionar =
    perfil.rol === 'propietario' ||
    misClubes.some(
      (c) =>
        c.esPropietario ||
        c.roles.includes('Administrador') ||
        c.roles.includes('Entrenador'),
    );

  if (!puedeGestionar) {
    redirect('/perfil');
  }

  if (misClubes.length > 0) {
    redirect('/clubes/editar');
  } else {
    redirect('/clubes/nuevo');
  }
}
