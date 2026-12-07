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
import { IconoClub } from '../componentes/deporte/iconos-deporte';
import {
  CanchaDeporteSVG,
  claseCanchaDeporte,
  IconoJugadorCancha,
} from '../componentes/deporte/cancha-deporte';
import { UnirseClubCodigo } from '../componentes/clubes/unirse-club-codigo';
import {
  emparejarTitularesConFormacion,
  esquemasParaDeporte,
} from './clubes/alineaciones/esquemas-tacticos';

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

interface FotoCard {
  src: string;
  pos: string;
}

const FOTOS_POR_DEPORTE: Record<string, [FotoCard, FotoCard, FotoCard, FotoCard, FotoCard]> = {
  futbol: [
    { src: '/cards/futbol/torneo.webp', pos: '50% 24%' },
    { src: '/cards/futbol/plantilla.webp', pos: '48% 28%' },
    { src: '/cards/futbol/categorias.webp', pos: '38% 36%' },
    { src: '/cards/futbol/alineaciones.webp', pos: '50% 22%' },
    { src: '/cards/futbol/perfil.webp', pos: '56% 22%' },
  ],
  baloncesto: [
    { src: '/cards/baloncesto/torneo.webp', pos: '52% 28%' },
    { src: '/cards/baloncesto/plantilla.webp', pos: '50% 34%' },
    { src: '/cards/baloncesto/categorias.webp', pos: '50% 26%' },
    { src: '/cards/baloncesto/alineaciones.webp', pos: '48% 26%' },
    { src: '/cards/baloncesto/perfil.webp', pos: '46% 18%' },
  ],
  beisbol: [
    { src: '/cards/beisbol/torneo.webp', pos: '48% 24%' },
    { src: '/cards/beisbol/plantilla.webp', pos: '46% 32%' },
    { src: '/cards/beisbol/categorias.webp', pos: '50% 24%' },
    { src: '/cards/beisbol/alineaciones.webp', pos: '50% 28%' },
    { src: '/cards/beisbol/perfil.webp', pos: '56% 20%' },
  ],
  voleibol: [
    { src: '/cards/voleibol/torneo.webp', pos: '50% 28%' },
    { src: '/cards/voleibol/plantilla.webp', pos: '48% 30%' },
    { src: '/cards/voleibol/categorias.webp', pos: '50% 30%' },
    { src: '/cards/voleibol/alineaciones.webp', pos: '26% 36%' },
    { src: '/cards/voleibol/perfil.webp', pos: '52% 35%' },
  ],
  tenis: [
    { src: '/cards/tenis/torneo.webp', pos: '50% 24%' },
    { src: '/cards/tenis/plantilla.webp', pos: '50% 35%' },
    { src: '/cards/tenis/categorias.webp', pos: '50% 24%' },
    { src: '/cards/tenis/alineaciones.webp', pos: '48% 28%' },
    { src: '/cards/tenis/perfil.webp', pos: '42% 28%' },
  ],
  padel: [
    { src: '/cards/padel/torneo.webp', pos: '50% 38%' },
    { src: '/cards/padel/plantilla.webp', pos: '50% 28%' },
    { src: '/cards/padel/categorias.webp', pos: '50% 28%' },
    { src: '/cards/padel/alineaciones.webp', pos: '50% 28%' },
    { src: '/cards/padel/perfil.webp', pos: '50% 26%' },
  ],
};

const FOTOS_MULTIDEPORTE: [FotoCard, FotoCard, FotoCard, FotoCard, FotoCard] = [
  { src: '/cards/futbol/torneo.webp', pos: '50% 24%' },
  { src: '/cards/baloncesto/plantilla.webp', pos: '50% 34%' },
  { src: '/cards/beisbol/categorias.webp', pos: '50% 24%' },
  { src: '/cards/voleibol/alineaciones.webp', pos: '26% 36%' },
  { src: '/cards/tenis/perfil.webp', pos: '42% 28%' },
];

function obtenerFotosPorDeporte(deporte?: string | null) {
  const clave = deporte?.toLowerCase().trim() ?? '';
  return FOTOS_POR_DEPORTE[clave] ?? FOTOS_MULTIDEPORTE;
}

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

  const alineacionActiva = alineaciones.find((a) => a.esPrincipal) || alineaciones[0] || null;
  const titularesReales =
    alineacionActiva?.jugadores
      .filter((j) => j.rolConvocatoria === 'titular')
      .slice(0, 11) ?? [];

  const esquemasDeporte = clubActivo ? esquemasParaDeporte(clubActivo.deporte) : [];
  const esquemaBase =
    esquemasDeporte.find((e) => e.nombre === alineacionActiva?.esquema) ?? esquemasDeporte[0];

  const slotsBase =
    esquemaBase?.slots ?? FORMACION_DEFECTO.map((n) => ({ etiqueta: n.pos, x: n.x, y: n.y }));

  const emparejados = emparejarTitularesConFormacion(slotsBase, titularesReales);

  const nodosCancha = emparejados.map(({ slot, indice, titular }) => {
    const primerNombre = titular?.nombres?.trim().split(/\s+/)[0] ?? '';
    const nombreCompleto = titular?.nombres
      ? `${titular.nombres} ${titular.apellidos ?? ''}`.trim()
      : '';
    const dorsal =
      titular?.numeroCamiseta != null
        ? String(titular.numeroCamiseta)
        : primerNombre
          ? primerNombre[0].toUpperCase()
          : '';
    return {
      clave: titular?.id ?? `slot-${indice}-${slot.etiqueta}`,
      etiqueta: titular?.posicionTactica || slot.etiqueta,
      nombre: primerNombre,
      dorsal,
      nombreCompleto,
      asignado: Boolean(titular),
      esCapitan: Boolean(titular?.esCapitan),
      x: Math.min(90, Math.max(10, Number(titular?.posX ?? slot.x) || slot.x)),
      y: Math.min(90, Math.max(10, Number(titular?.posY ?? slot.y) || slot.y)),
    };
  });

  const verificado = perfil.estadoVerificacion === 'verificado';
  const puedeGestionarClub =
    perfil.rol === 'propietario' ||
    Boolean(
      clubActivo?.esPropietario ||
        clubActivo?.roles.includes('Administrador') ||
        clubActivo?.roles.includes('Entrenador'),
    );
  const esquemaActual = alineacionActiva?.esquema || esquemaBase?.nombre || '4-3-3';
  const nombresCategorias = categorias.slice(0, 2).map((c) => c.nombre).join(' · ');
  const [fotoTorneo, fotoPlantilla, fotoCategorias, fotoAlineaciones, fotoPerfil] =
    obtenerFotosPorDeporte(clubActivo?.deporte);

  const contenidoHeroCancha = (
    <>
      <div className="kancha-hero-cancha__cabecera">
        <div>
          <h1 className="kancha-titulo-equipo kancha-hero-cancha__titulo">
            {clubActivo?.nombre}
          </h1>
          <span className="kancha-hero-cancha__esquema">
            {esquemaActual} · {clubActivo?.deporte.toUpperCase()}
            {alineacionActiva?.categoriaNombre ? ` · ${alineacionActiva.categoriaNombre.toUpperCase()}` : ''}
          </span>
        </div>
        <span className="kancha-pill-estado">
          {alineacionActiva ? alineacionActiva.nombre.toUpperCase() : 'FORMACIÓN BASE'}
        </span>
      </div>

      <div className="kancha-cancha-escena">
        <div className={`kancha-cancha-3d ${claseCanchaDeporte(clubActivo?.deporte)}`}>
          <div className="kancha-cancha-3d__superficie">
            <CanchaDeporteSVG deporte={clubActivo?.deporte} />
          </div>

          {nodosCancha.map((n) => (
            <div
              key={n.clave}
              className={`kancha-nodo-jugador${n.asignado ? ' asignado' : ' vacante'}`}
              style={{ left: `${n.x}%`, top: `${n.y}%` }}
              title={n.nombreCompleto ? `${n.nombreCompleto} · ${n.etiqueta}` : n.etiqueta}
            >
              <span className="kancha-nodo-jugador__icono-wrap">
                <IconoJugadorCancha asignado={n.asignado} dorsal={n.dorsal} size={34} />
                {n.esCapitan && <span className="kancha-nodo-jugador__cap">C</span>}
              </span>
              {n.nombre && <span className="kancha-nodo-jugador__nombre">{n.nombre}</span>}
              <span
                className={`kancha-nodo-jugador__pos${n.asignado ? '' : ' kancha-nodo-jugador__pos--vacante'}`}
              >
                {n.etiqueta}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="kancha-hero-cancha__pie">
        <span>PIZARRA TÁCTICA</span>
        <span className="kancha-hero-cancha__cta">
          {puedeGestionarClub ? 'GESTIONAR ALINEACIÓN →' : 'FORMACIÓN ACTUAL'}
        </span>
      </div>
    </>
  );

  return (
    <main className="kancha-hub">
      {clubActivo ? (
        <div className="kancha-hub-grid">
          {/* PANEL IZQUIERDO PRINCIPAL: PIZARRA / CANCHA 3D EN PERSPECTIVA */}
          {puedeGestionarClub ? (
            <Link href="/clubes/alineaciones" className="kancha-hero-cancha">
              {contenidoHeroCancha}
            </Link>
          ) : (
            <div className="kancha-hero-cancha" style={{ cursor: 'default' }}>
              {contenidoHeroCancha}
            </div>
          )}

          {/* GRID DERECHO 2x3 DE CONTENEDORES MODULARES */}
          <div className="kancha-bento">
            {/* 1. MI CLUB */}
            <Link
              href={
                !puedeGestionarClub
                  ? '/perfil'
                  : clubActivo.esPropietario
                    ? '/clubes/editar'
                    : '/clubes/categorias'
              }
              className="kancha-tile"
            >
              <div className="kancha-tile__cuerpo" style={{ justifyContent: 'center', gap: '0.35rem' }}>
                <span className="kancha-tile__sub">MI CLUB</span>
                <strong className="kancha-titulo-equipo kancha-tile__titulo">
                  {clubActivo.nombre}
                </strong>
                <span className="kancha-tile__desc">
                  {clubActivo.ciudad ? clubActivo.ciudad.toUpperCase() : 'SEDE OFICIAL'} ·{' '}
                  {clubActivo.esPropietario ? 'PROPIETARIO' : 'JUGADOR'}
                </span>
              </div>
              <div className="kancha-tile__arte">
                {clubActivo.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={clubActivo.logoUrl}
                    alt={clubActivo.nombre}
                    className="kancha-tile__escudo-img"
                  />
                ) : (
                  <div
                    className="kancha-tile__escudo-inicial"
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

            {puedeGestionarClub ? (
              <>
                {/* 2. TORNEO */}
                <Link href="/torneos" className="kancha-tile kancha-tile--imagen">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={fotoTorneo.src}
                    alt=""
                    className="kancha-tile__foto"
                    style={{ objectPosition: fotoTorneo.pos }}
                  />
                  <div className="kancha-tile__cuerpo">
                    <span className="kancha-tile__sub">TORNEO</span>
                    <strong className="kancha-titulo-equipo kancha-tile__titulo">
                      COMPETENCIAS
                    </strong>
                    <p className="kancha-tile__desc-linea">
                      Fixture oficial, ligas y tabla de posiciones.
                    </p>
                  </div>
                </Link>

                {/* 3. PLANTILLA */}
                <Link href="/clubes/plantilla" className="kancha-tile kancha-tile--imagen">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={fotoPlantilla.src}
                    alt=""
                    className="kancha-tile__foto"
                    style={{ objectPosition: fotoPlantilla.pos }}
                  />
                  <div className="kancha-tile__cuerpo">
                    <span className="kancha-tile__sub">PLANTILLA</span>
                    <strong className="kancha-titulo-equipo kancha-tile__titulo">
                      EQUIPO Y ATLETAS
                    </strong>
                    <p className="kancha-tile__desc-linea">
                      Atletas activos y cuentas vinculadas.
                    </p>
                  </div>
                </Link>

                {/* 4. CATEGORÍAS */}
                <Link href="/clubes/categorias" className="kancha-tile kancha-tile--imagen">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={fotoCategorias.src}
                    alt=""
                    className="kancha-tile__foto"
                    style={{ objectPosition: fotoCategorias.pos }}
                  />
                  <div className="kancha-tile__cuerpo">
                    <span className="kancha-tile__sub">CATEGORÍAS</span>
                    <strong className="kancha-titulo-equipo kancha-tile__titulo">
                      DIVISIONES
                    </strong>
                    <p className="kancha-tile__desc-linea">
                      {nombresCategorias
                        ? `Activas: ${nombresCategorias}.`
                        : 'Organiza las divisiones del club.'}
                    </p>
                  </div>
                </Link>

                {/* 5. ALINEACIONES */}
                <Link href="/clubes/alineaciones" className="kancha-tile kancha-tile--imagen">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={fotoAlineaciones.src}
                    alt=""
                    className="kancha-tile__foto"
                    style={{ objectPosition: fotoAlineaciones.pos }}
                  />
                  <div className="kancha-tile__cuerpo">
                    <span className="kancha-tile__sub">ALINEACIONES</span>
                    <strong className="kancha-titulo-equipo kancha-tile__titulo">
                      PIZARRA TÁCTICA
                    </strong>
                    <p className="kancha-tile__desc-linea">
                      {alineaciones.length}{' '}
                      {alineaciones.length === 1 ? 'formación guardada.' : 'formaciones guardadas.'}
                    </p>
                  </div>
                </Link>
              </>
            ) : (
              <div className="kancha-tile" style={{ cursor: 'default' }}>
                <div className="kancha-tile__cuerpo" style={{ width: '100%' }}>
                  <span className="kancha-tile__sub">UNIRSE A OTRO CLUB</span>
                  <strong className="kancha-titulo-equipo kancha-tile__titulo">
                    TENGO UN CÓDIGO
                  </strong>
                  <UnirseClubCodigo />
                </div>
              </div>
            )}

            {/* 6. MI PERFIL */}
            <Link href="/perfil" className="kancha-tile kancha-tile--imagen">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={fotoPerfil.src}
                alt=""
                className="kancha-tile__foto"
                style={{ objectPosition: fotoPerfil.pos }}
              />
              <div className="kancha-tile__cuerpo">
                <span className="kancha-tile__sub">MI PERFIL</span>
                <strong className="kancha-titulo-equipo kancha-tile__titulo">
                  {perfil.nombres}
                </strong>
                <p className="kancha-tile__desc-linea">
                  {verificado ? 'Cuenta verificada' : 'Carnet QR digital'} · #{perfil.codigoPublico}
                </p>
              </div>
            </Link>
          </div>
        </div>
      ) : puedeGestionarClub ? (
        <div className="kancha-hub-grid">
          <Link href="/clubes/nuevo" className="kancha-hero-cancha">
            <div className="kancha-hero-cancha__cabecera">
              <div>
                <h1 className="kancha-titulo-equipo kancha-hero-cancha__titulo">
                  CREA TU CLUB
                </h1>
                <span className="kancha-hero-cancha__esquema">
                  INSTITUCIÓN DEPORTIVA · KANCHA
                </span>
              </div>
              <span className="kancha-pill-estado">COMENZAR</span>
            </div>

            <div className="kancha-cancha-escena" aria-hidden="true">
              <div className="kancha-cancha-3d">
                <div className="kancha-cancha-3d__lineas" />
                <div className="kancha-cancha-3d__circulo" />
                <div className="kancha-cancha-3d__area-sup" />
                <div className="kancha-cancha-3d__area-inf" />
              </div>
            </div>

            <div className="kancha-hero-cancha__pie">
              <span>SIN CLUB ACTIVO</span>
              <span className="kancha-hero-cancha__cta">+ CREAR MI CLUB →</span>
            </div>
          </Link>

          <div className="kancha-bento">
            <div className="kancha-tile kancha-tile--span2" style={{ cursor: 'default' }}>
              <div className="kancha-tile__cuerpo" style={{ width: '100%' }}>
                <span className="kancha-tile__sub">VINCULARSE A UN EQUIPO</span>
                <strong className="kancha-titulo-equipo kancha-tile__titulo">
                  TENGO UN CÓDIGO DE CLUB
                </strong>
                <UnirseClubCodigo />
              </div>
            </div>

            <Link href="/torneos" className="kancha-tile kancha-tile--imagen">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={fotoTorneo.src}
                alt=""
                className="kancha-tile__foto"
                style={{ objectPosition: fotoTorneo.pos }}
              />
              <div className="kancha-tile__cuerpo">
                <span className="kancha-tile__sub">TORNEO</span>
                <strong className="kancha-titulo-equipo kancha-tile__titulo">COMPETENCIAS</strong>
                <p className="kancha-tile__desc-linea">Ligas y fixture oficial.</p>
              </div>
            </Link>

            <Link href="/perfil" className="kancha-tile kancha-tile--imagen">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={fotoPerfil.src}
                alt=""
                className="kancha-tile__foto"
                style={{ objectPosition: fotoPerfil.pos }}
              />
              <div className="kancha-tile__cuerpo">
                <span className="kancha-tile__sub">MI PERFIL</span>
                <strong className="kancha-titulo-equipo kancha-tile__titulo">{perfil.nombres}</strong>
                <p className="kancha-tile__desc-linea">Carnet QR #{perfil.codigoPublico}</p>
              </div>
            </Link>

            <Link href="/clubes/nuevo" className="kancha-tile kancha-tile--span2">
              <div className="kancha-tile__cuerpo">
                <span className="kancha-tile__sub">DIRECCIÓN DEPORTIVA</span>
                <strong className="kancha-titulo-equipo kancha-tile__titulo">
                  REGISTRAR INSTITUCIÓN
                </strong>
                <span className="kancha-tile__desc">
                  Personaliza escudo, colores, categorías y plantilla completa
                </span>
              </div>
              <div className="kancha-tile__arte">
                <IconoClub width={38} height={38} />
              </div>
            </Link>
          </div>
        </div>
      ) : (
        <div className="kancha-bento" style={{ maxWidth: '56rem', margin: '0 auto' }}>
          <div className="kancha-tile kancha-tile--span2" style={{ cursor: 'default' }}>
            <div className="kancha-tile__cuerpo" style={{ width: '100%' }}>
              <span className="kancha-tile__sub">VINCULARSE A UN EQUIPO</span>
              <strong className="kancha-titulo-equipo kancha-tile__titulo">
                TENGO UN CÓDIGO DE CLUB
              </strong>
              <UnirseClubCodigo />
            </div>
          </div>

          <Link href="/perfil" className="kancha-tile kancha-tile--imagen kancha-tile--span2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={fotoPerfil.src}
              alt=""
              className="kancha-tile__foto"
              style={{ objectPosition: fotoPerfil.pos }}
            />
            <div className="kancha-tile__cuerpo">
              <span className="kancha-tile__sub">MI PERFIL</span>
              <strong className="kancha-titulo-equipo kancha-tile__titulo">{perfil.nombres}</strong>
              <p className="kancha-tile__desc-linea">
                {verificado ? 'Identidad verificada' : 'Carnet QR digital'} · #{perfil.codigoPublico}
              </p>
            </div>
          </Link>
        </div>
      )}
    </main>
  );
}
