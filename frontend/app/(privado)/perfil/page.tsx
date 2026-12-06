import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { COOKIE_CLUB_ACTIVO } from '../../../lib/cookies';
import { requerirSesion } from '../../../lib/sesion';
import { obtenerMisClubes } from '../../acciones/clubes';
import { obtenerPerfilCompleto } from '../../acciones/perfil';
import { CarnetDigital } from '../../componentes/perfil/carnet-digital';
import { MisClubesPerfil } from '../../componentes/clubes/mis-clubes-perfil';

export const dynamic = 'force-dynamic';

export default async function PaginaMiPerfil() {
  await requerirSesion();
  const [perfilCompleto, misClubes, cookieStore] = await Promise.all([
    obtenerPerfilCompleto(),
    obtenerMisClubes(),
    cookies(),
  ]);

  if (!perfilCompleto) {
    redirect('/login');
  }

  const { usuario, membresias } = perfilCompleto;
  const clubActivoId = cookieStore.get(COOKIE_CLUB_ACTIVO)?.value;
  const esPropietarioPerfil =
    usuario.rol === 'propietario' || misClubes.some((c) => c.esPropietario);

  return (
    <main
      className="kancha-hub kancha-form-recto"
      style={{ maxWidth: '64rem', margin: '0 auto' }}
    >
      <div className="mb-5">
        <span className="kancha-etiqueta">IDENTIDAD DEPORTIVA</span>
        <h1 className="kancha-titulo-equipo mt-1 mb-0 text-[1.95rem]">
          MI PERFIL Y CREDENCIAL
        </h1>
        <p className="sub mt-1 mb-0 text-sm">
          Consulta tu tarjeta vertical de atleta, gira el reverso para ver tu ficha completa y
          gestiona tus clubes afiliados.
        </p>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
        <div className="flex justify-center lg:justify-start">
          <CarnetDigital perfilCompleto={perfilCompleto} />
        </div>

        <div className="flex flex-col gap-4">
          <MisClubesPerfil
            clubes={misClubes}
            clubActivoId={clubActivoId}
            membresias={membresias}
            esPropietarioPerfil={esPropietarioPerfil}
          />
        </div>
      </div>
    </main>
  );
}
