import type { Metadata } from 'next';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { COOKIE_CLUB_ACTIVO } from '../../../../lib/cookies';
import { requerirSesion } from '../../../../lib/sesion';
import { obtenerMisClubes } from '../../../acciones/clubes';
import { FormularioEditarClub } from './formulario-editar';

export const metadata: Metadata = {
  title: 'Modificar club | Kancha',
  description: 'Edita los datos de tu club deportivo, actualiza su escudo y ajusta la paleta de colores institucional.',
};

export const dynamic = 'force-dynamic';

export default async function PaginaEditarClub() {
  await requerirSesion();
  const misClubes = await obtenerMisClubes();

  const cookieStore = await cookies();
  const idGuardado = cookieStore.get(COOKIE_CLUB_ACTIVO)?.value;

  // Tomar el club activo o el primer club donde sea propietario
  const clubActivo =
    misClubes.find((c) => c.id === idGuardado) ||
    misClubes.find((c) => c.esPropietario) ||
    misClubes[0] ||
    null;

  if (!clubActivo) {
    redirect('/clubes/nuevo');
  }

  return (
    <main style={{ width: 'min(36rem, 100%)', margin: '0 auto', paddingBottom: '3rem' }}>
      <div style={{ marginBottom: '1.5rem' }}>
        <Link
          href="/"
          className="suave"
          style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem' }}
        >
          ← Volver al inicio
        </Link>
        <h1 style={{ marginTop: '0.75rem', fontSize: '1.75rem' }}>Modificar mi club</h1>
        <p className="sub" style={{ marginBottom: '0.75rem' }}>
          Actualiza los datos, deporte, sede o identidad de color de <strong>{clubActivo.nombre}</strong>.
        </p>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <Link href="/clubes/categorias" className="boton boton-secundario boton-chico" style={{ textDecoration: 'none' }}>
            Categorías
          </Link>
          <Link href="/clubes/plantilla" className="boton boton-secundario boton-chico" style={{ textDecoration: 'none' }}>
            Plantilla
          </Link>
          <Link href="/clubes/alineaciones" className="boton boton-secundario boton-chico" style={{ textDecoration: 'none' }}>
            Alineaciones
          </Link>
          <Link href="/clubes/editar" className="boton boton-chico" style={{ textDecoration: 'none' }}>
            Datos y colores
          </Link>
        </div>
      </div>

      <section className="tarjeta" style={{ padding: '1.5rem' }}>
        <FormularioEditarClub club={clubActivo} />
      </section>
    </main>
  );
}
