import type { ReactNode } from 'react';
import { cookies } from 'next/headers';
import { requerirSesion } from '../../lib/sesion';
import { COOKIE_CLUB_ACTIVO } from '../../lib/cookies';
import { calcularVariablesTema } from '../../lib/tema';
import { cerrarSesion } from '../acciones/auth';
import { obtenerMisClubes } from '../acciones/clubes';
import { NavegacionInferior } from '../componentes/navegacion-inferior';
import { SelectorClub } from '../componentes/selector-club';

export const dynamic = 'force-dynamic';

// Toda página privada cuelga de este layout: sin sesión válida en el backend, no hay render.
export default async function LayoutPrivado({ children }: { children: ReactNode }) {
  const perfil = await requerirSesion();
  const misClubes = await obtenerMisClubes();

  const cookieStore = await cookies();
  const idGuardado = cookieStore.get(COOKIE_CLUB_ACTIVO)?.value;

  const clubActivo = misClubes.find((c) => c.id === idGuardado) || misClubes[0] || null;

  // Inyección de variables CSS completas para header, menú, fondo, botones y contrastes
  const estiloTema = clubActivo
    ? (calcularVariablesTema(
        clubActivo.colorPrimario ?? '#3ecf8e',
        clubActivo.colorSecundario ?? '#1f7a52',
        clubActivo.colorAcento ?? '#6ef0b0',
        clubActivo.colorFondo ?? '#0b0f14'
      ) as unknown as Record<string, string>)
    : null;

  return (
    <>
      {/* Inyección directa en el DOM para que html y body adopten el fondo y colores sin cajas residuales */}
      {estiloTema && (
        <style
          id="kancha-tema-servidor"
          dangerouslySetInnerHTML={{
            __html: `
              :root, html, body {
                ${Object.entries(estiloTema)
                  .map(([k, v]) => `${k}: ${v};`)
                  .join('\n')}
                background-color: var(--fondo) !important;
                color: var(--texto) !important;
              }
              .barra {
                background: var(--header-bg, var(--superficie)) !important;
                border-bottom: 1px solid var(--header-borde, var(--borde)) !important;
                color: var(--header-texto, var(--texto)) !important;
              }
            `,
          }}
        />
      )}

      <div
        style={{
          width: '100%',
          minHeight: '100dvh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          backgroundColor: 'var(--fondo)',
          color: 'var(--texto)',
          paddingTop: '5rem',
          paddingBottom: '3.5rem',
          paddingLeft: '1rem',
          paddingRight: '1rem',
          transition: 'background-color 0.4s ease, color 0.4s ease',
        }}
      >
        <header className="barra">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <SelectorClub clubes={misClubes} clubActivoId={clubActivo?.id} />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <span className="suave" style={{ fontSize: '0.85rem' }}>
              <span style={{ color: 'var(--header-texto, var(--texto))', fontWeight: 500 }}>
                {perfil.nombres} {perfil.apellidos}
              </span> · {perfil.correo}
            </span>
            <form action={cerrarSesion}>
              <button className="boton boton-secundario boton-chico" type="submit">
                Salir
              </button>
            </form>
          </div>
        </header>

        {children}
        <NavegacionInferior />
      </div>
    </>
  );
}
