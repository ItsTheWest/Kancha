import type { Metadata } from 'next';
import Link from 'next/link';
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

export default async function PaginaAlineacionesClub() {
  await requerirSesion();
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

  return (
    <main style={{ width: 'min(56rem, 100%)', margin: '0 auto', paddingBottom: '3rem' }}>
      <div style={{ marginBottom: '1.25rem' }}>
        <Link
          href="/"
          className="suave"
          style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem' }}
        >
          ← Volver al inicio
        </Link>
        <h1 style={{ marginTop: '0.75rem', fontSize: '1.75rem' }}>Alineaciones de {clubActivo.nombre}</h1>
        <p className="sub" style={{ marginBottom: '0.75rem' }}>
          Define el esquema táctico, ubica tus titulares en la cancha y organiza el banquillo por categoría.
        </p>

        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <Link href="/clubes/categorias" className="boton boton-secundario boton-chico" style={{ textDecoration: 'none' }}>
            Categorías
          </Link>
          <Link href="/clubes/plantilla" className="boton boton-secundario boton-chico" style={{ textDecoration: 'none' }}>
            Plantilla
          </Link>
          <Link href="/clubes/alineaciones" className="boton boton-chico" style={{ textDecoration: 'none' }}>
            Alineaciones
          </Link>
          {clubActivo.esPropietario && (
            <Link href="/clubes/editar" className="boton boton-secundario boton-chico" style={{ textDecoration: 'none' }}>
              Datos y colores
            </Link>
          )}
        </div>
      </div>

      <GestorAlineaciones
        clubId={clubActivo.id}
        deporte={clubActivo.deporte}
        colorPrimario={clubActivo.colorPrimario}
        categorias={categorias}
        miembros={plantilla.miembros}
        alineacionesIniciales={alineaciones}
        puedeGestionar={puedeGestionar}
      />
    </main>
  );
}
