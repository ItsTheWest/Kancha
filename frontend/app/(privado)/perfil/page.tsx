import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { COOKIE_CLUB_ACTIVO } from '../../../lib/cookies';
import { requerirSesion } from '../../../lib/sesion';
import {
  obtenerAlineacionesClub,
  obtenerCategoriasClub,
  obtenerMisClubes,
} from '../../acciones/clubes';
import { obtenerPerfilCompleto } from '../../acciones/perfil';
import { AccionesPerfil } from '../../componentes/perfil/acciones-perfil';
import { CarnetDigital } from '../../componentes/perfil/carnet-digital';
import { AlineacionesPerfil } from '../../componentes/perfil/alineaciones-perfil';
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
  const clubActivo = misClubes.find((c) => c.id === clubActivoId) ?? misClubes[0] ?? null;
  const [categoriasClub, alineacionesClub] = clubActivo
    ? await Promise.all([
        obtenerCategoriasClub(clubActivo.id),
        obtenerAlineacionesClub(clubActivo.id),
      ])
    : [[], []];
  const esPropietarioPerfil =
    usuario.rol === 'propietario' || misClubes.some((c) => c.esPropietario);

  return (
    <main
      className="kancha-hub kancha-form-recto"
      style={{ maxWidth: '64rem', margin: '0 auto' }}
    >
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="kancha-etiqueta">IDENTIDAD DEPORTIVA</span>
          <h1 className="kancha-titulo-equipo mt-1 mb-0 text-[1.95rem]">MI PERFIL Y CREDENCIAL</h1>
          <p className="sub mt-1 mb-0 text-sm">
            Tu carnet de atleta, tus clubes afiliados y las alineaciones de tu división.
          </p>
        </div>
        <AccionesPerfil usuario={usuario} />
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
          {clubActivo && (
            <AlineacionesPerfil
              clubNombre={clubActivo.nombre}
              deporte={clubActivo.deporte}
              categorias={categoriasClub}
              alineaciones={alineacionesClub}
              categoriaPropia={clubActivo.categoria}
            />
          )}
        </div>
      </div>
    </main>
  );
}
