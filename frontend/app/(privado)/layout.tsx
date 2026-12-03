import type { ReactNode } from 'react';
import { cookies } from 'next/headers';
import { requerirSesion } from '../../lib/sesion';
import { COOKIE_CLUB_ACTIVO } from '../../lib/cookies';
import { calcularLuminancia, calcularVariablesTema } from '../../lib/tema';
import { obtenerMisClubes } from '../acciones/clubes';
import { ShellPrivado } from '../componentes/shell-privado';

export const dynamic = 'force-dynamic';

// Toda página privada cuelga de este layout: sin sesión válida en el backend, no hay render.
export default async function LayoutPrivado({ children }: { children: ReactNode }) {
  const perfil = await requerirSesion();
  const misClubes = await obtenerMisClubes();

  const cookieStore = await cookies();
  const idGuardado = cookieStore.get(COOKIE_CLUB_ACTIVO)?.value;

  const clubActivo = misClubes.find((c) => c.id === idGuardado) || misClubes[0] || null;

  // Si el club conservaba el verde genérico anterior sin personalizar, mantenemos el rojo Kancha como base
  const primarioClub =
    clubActivo?.colorPrimario && clubActivo.colorPrimario.toLowerCase() !== '#3ecf8e'
      ? clubActivo.colorPrimario
      : '#e10600';
  const secundarioClub = clubActivo?.colorSecundario ?? '#161618';
  const acentoClub =
    clubActivo?.colorAcento && clubActivo.colorAcento.toLowerCase() !== '#6ef0b0'
      ? clubActivo.colorAcento
      : '#ff4a42';
  const fondoClub = clubActivo?.colorFondo ?? '#0a0a0a';

  const estiloTema = clubActivo
    ? (calcularVariablesTema(
        primarioClub,
        secundarioClub,
        acentoClub,
        fondoClub,
      ) as unknown as Record<string, string>)
    : null;

  const temaInicialOscuro = clubActivo?.colorFondo
    ? calcularLuminancia(clubActivo.colorFondo) <= 0.42
    : true;

  return (
    <>
      {estiloTema && (
        <style
          id="kancha-tema-servidor"
          dangerouslySetInnerHTML={{
            __html: `
              :root {
                --color-club-primario: ${estiloTema['--color-club-primario']};
                --color-club-secundario: ${estiloTema['--color-club-secundario']};
                --color-club-acento: ${estiloTema['--color-club-acento']};
                --color-texto-boton-primario: ${estiloTema['--color-texto-boton-primario']};
                --ok: ${estiloTema['--ok']};
              }
            `,
          }}
        />
      )}

      <ShellPrivado
        perfil={perfil}
        clubes={misClubes}
        clubActivo={clubActivo}
        temaInicialOscuro={temaInicialOscuro}
      >
        {children}
      </ShellPrivado>
    </>
  );
}
