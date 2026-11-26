import { redirect } from 'next/navigation';
import { requerirSesion } from '../../../lib/sesion';
import { obtenerMisClubes } from '../../acciones/clubes';

export const dynamic = 'force-dynamic';

export default async function PaginaClubes() {
  await requerirSesion();
  const misClubes = await obtenerMisClubes();

  if (misClubes.length > 0) {
    redirect('/clubes/editar');
  } else {
    redirect('/clubes/nuevo');
  }
}
