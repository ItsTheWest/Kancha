'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { ClubItem, Perfil } from '../../../lib/api';
import { clubTieneTemaPersonalizado, type ModoTemaPrivado } from '../../../lib/tema';
import { cerrarSesion } from '../../acciones/auth';
import {
  IconoBalon,
  IconoClub,
  IconoInicio,
  IconoKanchaK,
  IconoLuna,
  IconoPagos,
  IconoPaleta,
  IconoPerfil,
  IconoSalir,
  IconoSol,
  IconoTrofeo,
} from '../deporte/iconos-deporte';
import { FondoRegistro } from '../acceso/fondo-registro';
import { MenuUsuario } from './menu-usuario';
import { NavegacionInferior } from './navegacion-inferior';
import { SelectorClub } from './selector-club';

interface ShellPrivadoProps {
  perfil: Perfil;
  clubes: ClubItem[];
  clubActivo: ClubItem | null;
  temaInicialOscuro: boolean;
  temaInicialModo: ModoTemaPrivado;
  children: ReactNode;
}

const CLAVE_TEMA_MODO = 'kancha-tema-sistema';

type SeccionTablero = 'inicio' | 'club' | 'pagos' | 'torneo' | 'perfil';

function detectarSeccion(ruta: string): SeccionTablero {
  if (ruta.startsWith('/clubes')) return 'club';
  if (ruta.startsWith('/pagos')) return 'pagos';
  if (ruta.startsWith('/torneos')) return 'torneo';
  if (ruta.startsWith('/perfil')) return 'perfil';
  return 'inicio';
}

function tituloPorSeccion(seccion: SeccionTablero): string {
  switch (seccion) {
    case 'club':
      return 'MI CLUB';
    case 'pagos':
      return 'PAGOS';
    case 'torneo':
      return 'TORNEOS';
    case 'perfil':
      return 'MI PERFIL';
    default:
      return 'INICIO';
  }
}

export function ShellPrivado({
  perfil,
  clubes,
  clubActivo,
  temaInicialOscuro,
  temaInicialModo,
  children,
}: ShellPrivadoProps) {
  const ruta = usePathname();
  const [modoTema, setModoTema] = useState<ModoTemaPrivado>(temaInicialModo);
  const pistaRef = useRef<HTMLDivElement | null>(null);
  const tabsRef = useRef<Array<HTMLAnchorElement | null>>([]);
  const [indicador, setIndicador] = useState<{ izq: number; ancho: number; visible: boolean }>({
    izq: 0,
    ancho: 0,
    visible: false,
  });
  const [indicadorAnimado, setIndicadorAnimado] = useState(false);

  const tienePersonalizado = clubTieneTemaPersonalizado(clubActivo);

  // Hidratar modo guardado y escuchar cambios en vivo desde el personalizador
  useEffect(() => {
    const temaGuardado = localStorage.getItem(CLAVE_TEMA_MODO) as ModoTemaPrivado | null;
    if (temaGuardado === 'oscuro' || temaGuardado === 'claro') {
      setModoTema(temaGuardado);
    } else if (temaGuardado === 'personalizado' && tienePersonalizado) {
      setModoTema('personalizado');
    }

    const alCambiarExterno = (ev: Event) => {
      const detalle = (ev as CustomEvent<ModoTemaPrivado>).detail;
      if (detalle === 'claro' || detalle === 'oscuro') {
        setModoTema(detalle);
        localStorage.setItem(CLAVE_TEMA_MODO, detalle);
        document.cookie = `kancha_modo_tema=${detalle}; path=/; max-age=31536000; SameSite=Lax`;
      } else if (detalle === 'personalizado' && clubActivo) {
        setModoTema('personalizado');
        if (tienePersonalizado) {
          localStorage.setItem(CLAVE_TEMA_MODO, detalle);
          document.cookie = `kancha_modo_tema=${detalle}; path=/; max-age=31536000; SameSite=Lax`;
        }
      }
    };
    window.addEventListener('kancha:modo-tema', alCambiarExterno);
    return () => window.removeEventListener('kancha:modo-tema', alCambiarExterno);
  }, [tienePersonalizado]);

  const modoEfectivo: ModoTemaPrivado =
    !tienePersonalizado && modoTema === 'personalizado' ? 'oscuro' : modoTema;

  // Sincronizar modo sobre :root
  useEffect(() => {
    document.documentElement.setAttribute('data-tema-privado', modoEfectivo);
  }, [modoEfectivo]);

  function seleccionarModoTema(nuevoModo: ModoTemaPrivado) {
    setModoTema(nuevoModo);
    localStorage.setItem(CLAVE_TEMA_MODO, nuevoModo);
    document.cookie = `kancha_modo_tema=${nuevoModo}; path=/; max-age=31536000; SameSite=Lax`;
  }

  const esOnboarding = ruta.startsWith('/completar-perfil') || ruta.startsWith('/verificar-correo');

  const esPropietarioCuenta =
    perfil.rol === 'propietario' || clubes.some((c) => c.esPropietario);
  const esGestorOPropietario =
    perfil.rol === 'propietario' ||
    Boolean(
      clubActivo?.esPropietario ||
        clubActivo?.roles.includes('Administrador') ||
        clubActivo?.roles.includes('Entrenador'),
    );

  // Cobros y pagos: administrador, tesorero y propietario del club.
  const esGestorDePagos = Boolean(
    clubActivo &&
      (clubActivo.esPropietario || clubActivo.roles.some((r) => r === 'Administrador' || r === 'Tesorero')),
  );

  const seccionActiva = detectarSeccion(ruta);
  const tituloHeader = tituloPorSeccion(seccionActiva);

  const menuPrincipal = [
    { id: 'inicio' as const, href: '/', etiqueta: 'INICIO', Icono: IconoInicio },
    ...(esGestorOPropietario
      ? [
          {
            id: 'club' as const,
            href: clubActivo ? '/clubes/plantilla' : '/clubes/nuevo',
            etiqueta: 'MI CLUB',
            Icono: IconoClub,
          },
          ...(esGestorDePagos
            ? [{ id: 'pagos' as const, href: '/pagos', etiqueta: 'PAGOS', Icono: IconoPagos }]
            : []),
          { id: 'torneo' as const, href: '/torneos', etiqueta: 'TORNEO', Icono: IconoTrofeo },
        ]
      : esGestorDePagos
        ? [{ id: 'pagos' as const, href: '/pagos', etiqueta: 'PAGOS', Icono: IconoPagos }]
        : []),
    { id: 'perfil' as const, href: '/perfil', etiqueta: 'PERFIL', Icono: IconoPerfil },
  ];

  const subopcionesPorSeccion: Record<
    SeccionTablero,
    Array<{ href: string; etiqueta: string; activo: boolean }>
  > = {
    inicio: [
      { href: '/', etiqueta: 'CENTRAL', activo: ruta === '/' },
      ...(esGestorOPropietario && clubActivo
        ? [
            { href: '/clubes/alineaciones', etiqueta: 'PIZARRA', activo: false },
            { href: '/clubes/plantilla', etiqueta: 'PLANTILLA', activo: false },
          ]
        : esPropietarioCuenta
          ? [{ href: '/clubes/nuevo', etiqueta: 'CREAR MI CLUB', activo: false }]
          : []),
    ],
    club: clubActivo
      ? [
          { href: '/clubes/plantilla', etiqueta: 'PLANTILLA', activo: ruta.startsWith('/clubes/plantilla') },
          { href: '/clubes/categorias', etiqueta: 'CATEGORÍAS', activo: ruta.startsWith('/clubes/categorias') },
          { href: '/clubes/alineaciones', etiqueta: 'ALINEACIONES', activo: ruta.startsWith('/clubes/alineaciones') },
          ...(clubActivo.esPropietario ||
          clubActivo.roles.some((r) => ['Administrador', 'Entrenador', 'Tesorero'].includes(r))
            ? [{ href: '/clubes/archivos', etiqueta: 'ARCHIVOS', activo: ruta.startsWith('/clubes/archivos') }]
            : []),
          ...(clubActivo.esPropietario
            ? [{ href: '/clubes/editar', etiqueta: 'CLUB Y COLORES', activo: ruta.startsWith('/clubes/editar') }]
            : []),
        ]
      : [{ href: '/clubes/nuevo', etiqueta: 'CREAR MI CLUB', activo: ruta.startsWith('/clubes/nuevo') }],
    pagos: [
      { href: '/pagos', etiqueta: 'PAGOS DE JUGADORES', activo: ruta === '/pagos' },
      { href: '/pagos/registrar', etiqueta: 'REGISTRAR PAGO', activo: ruta.startsWith('/pagos/registrar') },
      { href: '/pagos/conceptos', etiqueta: 'CONCEPTOS DE PAGOS', activo: ruta.startsWith('/pagos/conceptos') },
      { href: '/pagos/cobro', etiqueta: 'CUENTAS Y TASAS', activo: ruta.startsWith('/pagos/cobro') },
    ],
    torneo: [
      { href: '/torneos', etiqueta: 'COMPETENCIAS', activo: ruta === '/torneos' },
      { href: '/torneos?tab=fixture', etiqueta: 'FIXTURE', activo: false },
      { href: '/torneos?tab=tabla', etiqueta: 'TABLA', activo: false },
    ],
    perfil: [],
  };

  const subopcionesActivas = subopcionesPorSeccion[seccionActiva];
  const mostrarSubheader =
    !esOnboarding && seccionActiva !== 'inicio' && subopcionesActivas.length > 0;
  const indiceActivo = subopcionesActivas.findIndex((s) => s.activo);

  const recalcularIndicador = useCallback(() => {
    const el = indiceActivo >= 0 ? tabsRef.current[indiceActivo] : null;
    if (!el || !mostrarSubheader) {
      setIndicador((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }
    const margen = 7;
    const izq = el.offsetLeft + margen;
    const ancho = Math.max(16, el.offsetWidth - margen * 2);
    setIndicador({ izq, ancho, visible: true });
  }, [indiceActivo, mostrarSubheader]);

  useLayoutEffect(() => {
    recalcularIndicador();
    if (indicadorAnimado && indiceActivo >= 0) {
      tabsRef.current[indiceActivo]?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
        inline: 'nearest',
      });
    }
    if (!indicadorAnimado && mostrarSubheader && indiceActivo >= 0) {
      const frameId = requestAnimationFrame(() => setIndicadorAnimado(true));
      return () => cancelAnimationFrame(frameId);
    }
  }, [recalcularIndicador, indicadorAnimado, indiceActivo, mostrarSubheader]);

  useEffect(() => {
    if (!mostrarSubheader) {
      setIndicadorAnimado(false);
      return;
    }
    const pista = pistaRef.current;
    if (!pista || typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', recalcularIndicador);
      return () => window.removeEventListener('resize', recalcularIndicador);
    }
    const ro = new ResizeObserver(recalcularIndicador);
    ro.observe(pista);
    window.addEventListener('resize', recalcularIndicador);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', recalcularIndicador);
    };
  }, [mostrarSubheader, recalcularIndicador]);

  if (esOnboarding) {
    return (
      <div
        className="kancha-onboarding"
        data-tema-privado={modoEfectivo === 'claro' ? 'claro' : 'oscuro'}
      >
        <FondoRegistro />

        <header className="kancha-onboarding__barra">
          <div className="kancha-onboarding__acciones">
            <form action={cerrarSesion}>
              <button type="submit" className="kancha-onboarding__salir">
                <IconoSalir width={16} height={16} />
                <span>Salir</span>
              </button>
            </form>
          </div>
        </header>

        <div className="kancha-onboarding__centro">
          <div className="kancha-onboarding__marco">
            <div className="kancha-onboarding__logo">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={modoEfectivo === 'claro' ? '/kancha-wordmark-oscuro.png' : '/kancha-wordmark-claro.png'}
                alt="Kancha"
                className="kancha-onboarding__wordmark"
              />
            </div>
            {children}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`kancha-shell kancha-shell--tablero${mostrarSubheader ? '' : ' kancha-shell--sin-subnav'}`}
      data-tema-privado={modoEfectivo}
    >
      {/* HEADER DE ANCHO COMPLETO ARRIBA: Logo/Escudo + Nombre del Club/Kancha */}
      <header className="kancha-header">
        <div className="kancha-header__izq">
          <Link
            href="/"
            className="kancha-header__marca"
            title={clubActivo ? clubActivo.nombre.toUpperCase() : 'KANCHA'}
          >
            {clubActivo ? (
              <>
                <div className={`kancha-header__escudo${clubActivo.logoUrl ? ' con-logo' : ''}`}>
                  {clubActivo.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={clubActivo.logoUrl} alt={clubActivo.nombre} />
                  ) : (
                    <span>{clubActivo.nombre.slice(0, 1).toUpperCase()}</span>
                  )}
                </div>
                <span className="kancha-titulo-equipo kancha-header__nombre-club">
                  {clubActivo.nombre}
                </span>
              </>
            ) : (
              <>
                <IconoKanchaK className="kancha-header__monograma" />
                <span className="kancha-titulo-equipo kancha-header__nombre-club">KANCHA</span>
              </>
            )}
          </Link>

          {seccionActiva !== 'inicio' && (
            <div className="kancha-header__titulo">
              <span className="kancha-header__divisor" aria-hidden="true">/</span>
              <IconoBalon className="kancha-header__balon" width={15} height={15} />
              <span>{tituloHeader}</span>
            </div>
          )}
        </div>

        <div className="kancha-header__der">
          <SelectorClub
            clubes={clubes}
            clubActivoId={clubActivo?.id}
            puedeCrearClub={esPropietarioCuenta}
          />

          {/* 3 Modos de apariencia: Claro, Oscuro y Personalizado */}
          <div className="kancha-modos-tema" role="group" aria-label="Modo de color">
            <button
              type="button"
              className={`kancha-modo-btn${modoEfectivo === 'claro' ? ' activo' : ''}`}
              onClick={() => seleccionarModoTema('claro')}
              title="Modo Claro"
              aria-label="Modo Claro"
              aria-pressed={modoEfectivo === 'claro'}
            >
              <IconoSol width={15} height={15} />
            </button>
            <button
              type="button"
              className={`kancha-modo-btn${modoEfectivo === 'oscuro' ? ' activo' : ''}`}
              onClick={() => seleccionarModoTema('oscuro')}
              title="Modo Oscuro"
              aria-label="Modo Oscuro"
              aria-pressed={modoEfectivo === 'oscuro'}
            >
              <IconoLuna width={15} height={15} />
            </button>
            {tienePersonalizado && clubActivo && (
              <button
                type="button"
                className={`kancha-modo-btn${modoEfectivo === 'personalizado' ? ' activo' : ''}`}
                onClick={() => seleccionarModoTema('personalizado')}
                title={`Modo Personalizado (${clubActivo.nombre.toUpperCase()})`}
                aria-label="Modo Personalizado del Club"
                aria-pressed={modoEfectivo === 'personalizado'}
              >
                <IconoPaleta width={15} height={15} />
              </button>
            )}
          </div>

          <MenuUsuario perfil={perfil} puedeGestionar={esGestorOPropietario} />
        </div>
      </header>

      {/* RAIL VERTICAL FIJO DEBAJO DEL HEADER (sin fondo personalizado ni logo) */}
      <aside className="kancha-rail" aria-label="Menú principal">
        <nav className="kancha-rail__nav">
          {menuPrincipal.map(({ id, href, etiqueta, Icono }) => {
            const activo = seccionActiva === id;
            return (
              <Link
                key={id}
                href={href}
                className={`kancha-rail__tile${activo ? ' activo' : ''}`}
                aria-current={activo ? 'page' : undefined}
              >
                <span className="kancha-rail__tile-icono">
                  <Icono width={22} height={22} />
                </span>
                <span className="kancha-rail__tile-texto">{etiqueta}</span>
              </Link>
            );
          })}
        </nav>

        <div className="kancha-rail__pie">
          <form action={cerrarSesion} style={{ width: '100%' }}>
            <button type="submit" className="kancha-rail__salir" title="Cerrar sesión">
              <IconoSalir width={18} height={18} />
              <span>SALIR</span>
            </button>
          </form>
        </div>
      </aside>

      {/* CUERPO PRINCIPAL + SUBOPCIONES (solo fuera de Inicio) */}
      <div className="kancha-shell__cuerpo">
        {mostrarSubheader && (
          <nav className="kancha-subnav" aria-label="Subopciones de sección">
            <div ref={pistaRef} className="kancha-subnav__pista">
              {subopcionesActivas.map((sub, i) => (
                <Link
                  key={`${sub.href}-${sub.etiqueta}`}
                  ref={(el) => {
                    tabsRef.current[i] = el;
                  }}
                  href={sub.href}
                  className={`kancha-subnav__tab${sub.activo ? ' activo' : ''}`}
                >
                  {sub.etiqueta}
                </Link>
              ))}
              <span
                aria-hidden="true"
                className={`kancha-subnav__indicador${indicadorAnimado ? '' : ' sin-transicion'}`}
                style={{
                  transform: `translate3d(${indicador.izq}px, 0, 0)`,
                  width: `${indicador.ancho}px`,
                  opacity: indicador.visible ? 1 : 0,
                }}
              />
            </div>

            <div className="kancha-marca-agua" aria-hidden="true">
              <IconoKanchaK width={17} height={17} />
              <span>KANCHA</span>
            </div>
          </nav>
        )}

        <div className="kancha-shell__contenido">
          {!mostrarSubheader && (
            <div className="kancha-marca-agua kancha-marca-agua--flotante" aria-hidden="true">
              <IconoKanchaK width={17} height={17} />
              <span>KANCHA</span>
            </div>
          )}

          <div key={ruta} className="kancha-vista-transicion">
            {children}
          </div>
        </div>
      </div>

      <NavegacionInferior
        tieneClub={Boolean(clubActivo)}
        puedeGestionar={esGestorOPropietario}
      />
    </div>
  );
}
