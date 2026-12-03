import Link from 'next/link';
import { cookies } from 'next/headers';
import { requerirSesion } from '../../lib/sesion';
import { COOKIE_CLUB_ACTIVO } from '../../lib/cookies';
import { calcularContrasteTexto } from '../../lib/tema';
import {
  obtenerAlineacionesClub,
  obtenerCategoriasClub,
  obtenerMisClubes,
  obtenerPlantillaClub,
} from '../acciones/clubes';
import { IconoClub } from '../componentes/iconos-deporte';
import { UnirseClubCodigo } from '../componentes/unirse-club-codigo';

// Se evalúa en cada petición para mostrar el estado real del club activo.
export const dynamic = 'force-dynamic';

const FORMACION_DEFECTO = [
  { pos: 'POR', x: 50, y: 88 },
  { pos: 'LI', x: 18, y: 69 },
  { pos: 'DFC', x: 39, y: 72 },
  { pos: 'DFC', x: 61, y: 72 },
  { pos: 'LD', x: 82, y: 69 },
  { pos: 'MI', x: 24, y: 47 },
  { pos: 'MC', x: 50, y: 51 },
  { pos: 'MD', x: 76, y: 47 },
  { pos: 'EI', x: 22, y: 24 },
  { pos: 'DC', x: 50, y: 18 },
  { pos: 'ED', x: 78, y: 24 },
];

export default async function Inicio() {
  const perfil = await requerirSesion();
  const misClubes = await obtenerMisClubes();

  const cookieStore = await cookies();
  const idGuardado = cookieStore.get(COOKIE_CLUB_ACTIVO)?.value;
  const clubActivo = misClubes.find((c) => c.id === idGuardado) || misClubes[0] || null;

  const [categorias, plantilla, alineaciones] = clubActivo
    ? await Promise.all([
        obtenerCategoriasClub(clubActivo.id),
        obtenerPlantillaClub(clubActivo.id),
        obtenerAlineacionesClub(clubActivo.id),
      ])
    : [[], { miembros: [], rolesDisponibles: [] }, []];

  const alineacionActiva = alineaciones[0] || null;
  const titularesReales =
    alineacionActiva?.jugadores
      .filter((j) => j.rolConvocatoria === 'titular')
      .slice(0, 11) ?? [];

  const nodosCancha =
    titularesReales.length > 0
      ? titularesReales.map((j, idx) => ({
          clave: j.id || `${j.miembroId}-${idx}`,
          etiqueta: j.posicionTactica || 'JUG',
          dorsal: j.numeroCamiseta != null ? String(j.numeroCamiseta) : '',
          x: Math.min(90, Math.max(10, Number(j.posX) || 50)),
          y: Math.min(90, Math.max(12, Number(j.posY) || 50)),
        }))
      : FORMACION_DEFECTO.map((n, idx) => ({
          clave: `def-${idx}`,
          etiqueta: n.pos,
          dorsal: String(idx + 1),
          x: n.x,
          y: n.y,
        }));

  const vinculados = plantilla.miembros.filter((m) => m.vinculado).length;
  const verificado = perfil.estadoVerificacion === 'verificado';
  const esquemaActual = alineacionActiva?.esquema || '4-3-3';
  const nombresCategorias = categorias.slice(0, 2).map((c) => c.nombre).join(' · ');

  return (
    <main className="kancha-fifa-hub">
      {clubActivo ? (
        <div className="fifa-hub-grid">
          {/* PANEL IZQUIERDO GRANDE TIPO FIFA: PIZARRA / CANCHA 3D EN PERSPECTIVA */}
          <Link href="/clubes/alineaciones" className="fifa-hero-cancha">
            <div className="fifa-hero-cancha__cabecera">
              <div>
                <h1 className="kancha-titulo-equipo fifa-hero-cancha__titulo">
                  {clubActivo.nombre}
                </h1>
                <span className="fifa-hero-cancha__esquema">
                  {esquemaActual} · {clubActivo.deporte.toUpperCase()}
                </span>
              </div>
              <span className="fifa-pill-estado">
                {alineacionActiva ? alineacionActiva.nombre.toUpperCase() : 'FORMACIÓN BASE'}
              </span>
            </div>

            <div className="fifa-cancha-escena" aria-hidden="true">
              <div className="fifa-cancha-3d">
                <div className="fifa-cancha-3d__lineas" />
                <div className="fifa-cancha-3d__circulo" />
                <div className="fifa-cancha-3d__area-sup" />
                <div className="fifa-cancha-3d__area-inf" />

                {nodosCancha.map((n) => (
                  <div
                    key={n.clave}
                    className="fifa-nodo-jugador"
                    style={{ left: `${n.x}%`, top: `${n.y}%` }}
                  >
                    <span className="fifa-nodo-jugador__ficha">{n.dorsal || '•'}</span>
                    <span className="fifa-nodo-jugador__pos">{n.etiqueta}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="fifa-hero-cancha__pie">
              <span>PIZARRA TÁCTICA</span>
              <span className="fifa-hero-cancha__cta">GESTIONAR ALINEACIÓN →</span>
            </div>
          </Link>

          {/* GRID DERECHO 2x3 DE CONTENEDORES TIPO FIFA 21 CON DEPORTES ALTERNADOS */}
          <div className="fifa-bento">
            {/* 1. MI CLUB */}
            <Link
              href={clubActivo.esPropietario ? '/clubes/editar' : '/clubes/categorias'}
              className="fifa-tile"
            >
              <div className="fifa-tile__cuerpo" style={{ justifyContent: 'center', gap: '0.4rem' }}>
                <span className="fifa-tile__sub">MI CLUB</span>
                <strong className="kancha-titulo-equipo fifa-tile__titulo">
                  {clubActivo.nombre}
                </strong>
                <span className="fifa-tile__desc">
                  {clubActivo.ciudad ? clubActivo.ciudad.toUpperCase() : 'SEDE OFICIAL'} ·{' '}
                  {clubActivo.esPropietario ? 'PROPIETARIO' : 'MIEMBRO'}
                </span>
              </div>
              <div className="fifa-tile__arte">
                {clubActivo.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={clubActivo.logoUrl}
                    alt={clubActivo.nombre}
                    className="fifa-tile__escudo-img"
                  />
                ) : (
                  <div
                    className="fifa-tile__escudo-inicial"
                    style={{
                      background: clubActivo.colorPrimario ?? '#e10600',
                      color: calcularContrasteTexto(clubActivo.colorPrimario ?? '#e10600'),
                    }}
                  >
                    {clubActivo.nombre.slice(0, 1).toUpperCase()}
                  </div>
                )}
              </div>
            </Link>

            {/* 2. TORNEO (Fútbol) */}
            <Link href="/torneos" className="fifa-tile fifa-tile--imagen">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/cards/futbol-trio.jpg" alt="" className="fifa-tile__foto" />
              <div className="fifa-tile__cuerpo">
                <strong className="fifa-tile__titulo-fifa">TORNEO</strong>
                <p className="fifa-tile__desc-fifa">
                  Fixture oficial, ligas y tabla de posiciones.
                </p>
              </div>
            </Link>

            {/* 3. PLANTILLA (Baloncesto) */}
            <Link href="/clubes/plantilla" className="fifa-tile fifa-tile--imagen">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/cards/baloncesto-atleta.jpg" alt="" className="fifa-tile__foto" />
              <div className="fifa-tile__cuerpo">
                <strong className="fifa-tile__titulo-fifa">
                  PLANTILLA · {plantilla.miembros.length}
                </strong>
                <p className="fifa-tile__desc-fifa">
                  Atletas activos y {vinculados} con cuenta vinculada.
                </p>
              </div>
            </Link>

            {/* 4. CATEGORÍAS (Béisbol) */}
            <Link href="/clubes/categorias" className="fifa-tile fifa-tile--imagen">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/cards/beisbol-atleta.jpg" alt="" className="fifa-tile__foto" />
              <div className="fifa-tile__cuerpo">
                <strong className="fifa-tile__titulo-fifa">
                  CATEGORÍAS · {categorias.length}
                </strong>
                <p className="fifa-tile__desc-fifa">
                  {nombresCategorias
                    ? `Divisiones activas: ${nombresCategorias}.`
                    : 'Organiza las divisiones y cupos de tu club.'}
                </p>
              </div>
            </Link>

            {/* 5. ALINEACIONES (Voleibol — card resaltada con color del club) */}
            <Link href="/clubes/alineaciones" className="fifa-tile fifa-tile--imagen fifa-tile--acento">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/cards/voleibol-atleta.jpg" alt="" className="fifa-tile__foto" />
              <div className="fifa-tile__cuerpo">
                <strong className="fifa-tile__titulo-fifa">ALINEACIONES</strong>
                <p className="fifa-tile__desc-fifa">
                  Pizarra táctica y {alineaciones.length}{' '}
                  {alineaciones.length === 1 ? 'formación guardada.' : 'formaciones guardadas.'}
                </p>
              </div>
            </Link>

            {/* 6. MI PERFIL (Tenis) */}
            <Link href="/perfil" className="fifa-tile fifa-tile--imagen">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/cards/tenis-atleta.jpg" alt="" className="fifa-tile__foto" />
              <div className="fifa-tile__cuerpo">
                <strong className="fifa-tile__titulo-fifa">{perfil.nombres}</strong>
                <p className="fifa-tile__desc-fifa">
                  {verificado ? 'Cuenta verificada' : 'Carnet QR digital'} · #{perfil.codigoPublico}
                </p>
              </div>
            </Link>
          </div>
        </div>
      ) : (
        <div className="fifa-hub-grid">
          <Link href="/clubes/nuevo" className="fifa-hero-cancha">
            <div className="fifa-hero-cancha__cabecera">
              <div>
                <h1 className="kancha-titulo-equipo fifa-hero-cancha__titulo">
                  CREA TU CLUB
                </h1>
                <span className="fifa-hero-cancha__esquema">
                  INSTITUCIÓN DEPORTIVA · KANCHA
                </span>
              </div>
              <span className="fifa-pill-estado">COMENZAR</span>
            </div>

            <div className="fifa-cancha-escena" aria-hidden="true">
              <div className="fifa-cancha-3d">
                <div className="fifa-cancha-3d__lineas" />
                <div className="fifa-cancha-3d__circulo" />
                <div className="fifa-cancha-3d__area-sup" />
                <div className="fifa-cancha-3d__area-inf" />
              </div>
            </div>

            <div className="fifa-hero-cancha__pie">
              <span>SIN CLUB ACTIVO</span>
              <span className="fifa-hero-cancha__cta">+ CREAR MI CLUB →</span>
            </div>
          </Link>

          <div className="fifa-bento">
            <div className="fifa-tile fifa-tile--span2" style={{ cursor: 'default' }}>
              <div className="fifa-tile__cuerpo" style={{ width: '100%' }}>
                <span className="fifa-tile__sub">VINCULARSE A UN EQUIPO</span>
                <strong className="kancha-titulo-equipo fifa-tile__titulo">
                  TENGO UN CÓDIGO DE CLUB
                </strong>
                <UnirseClubCodigo />
              </div>
            </div>

            <Link href="/torneos" className="fifa-tile fifa-tile--imagen">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/cards/futbol-trio.jpg" alt="" className="fifa-tile__foto" />
              <div className="fifa-tile__cuerpo">
                <strong className="fifa-tile__titulo-fifa">TORNEO</strong>
                <p className="fifa-tile__desc-fifa">Ligas y fixture oficial.</p>
              </div>
            </Link>

            <Link href="/perfil" className="fifa-tile fifa-tile--imagen fifa-tile--acento">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/cards/tenis-atleta.jpg" alt="" className="fifa-tile__foto" />
              <div className="fifa-tile__cuerpo">
                <strong className="fifa-tile__titulo-fifa">{perfil.nombres}</strong>
                <p className="fifa-tile__desc-fifa">Carnet QR #{perfil.codigoPublico}</p>
              </div>
            </Link>

            <Link href="/clubes/nuevo" className="fifa-tile fifa-tile--span2">
              <div className="fifa-tile__cuerpo">
                <span className="fifa-tile__sub">DIRECCIÓN DEPORTIVA</span>
                <strong className="kancha-titulo-equipo fifa-tile__titulo">
                  REGISTRAR INSTITUCIÓN
                </strong>
                <span className="fifa-tile__desc">
                  Personaliza escudo, colores, categorías y plantilla completa
                </span>
              </div>
              <div className="fifa-tile__arte">
                <IconoClub width={38} height={38} />
              </div>
            </Link>
          </div>
        </div>
      )}
    </main>
  );
}
