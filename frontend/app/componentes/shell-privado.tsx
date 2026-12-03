'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import type { ClubItem, Perfil } from '../../lib/api';
import type { ModoTemaPrivado } from '../../lib/tema';
import { cerrarSesion } from '../acciones/auth';
import {
  IconoAjustes,
  IconoAlineaciones,
  IconoBalon,
  IconoCategorias,
  IconoClub,
  IconoInicio,
  IconoKanchaK,
  IconoLuna,
  IconoPaleta,
  IconoPanelFijar,
  IconoPerfil,
  IconoPlantilla,
  IconoSalir,
  IconoSol,
} from './iconos-deporte';
import { FondoRegistro } from './fondo-registro';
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

const CLAVE_SIDEBAR = 'kancha-sidebar-fija';
const CLAVE_TEMA_MODO = 'kancha-tema-sistema';

function tituloPorRuta(ruta: string): string {
  if (ruta === '/') return 'PANEL PRINCIPAL';
  if (ruta.startsWith('/clubes/categorias')) return 'CATEGORÍAS';
  if (ruta.startsWith('/clubes/plantilla')) return 'PLANTILLA';
  if (ruta.startsWith('/clubes/alineaciones')) return 'ALINEACIONES';
  if (ruta.startsWith('/clubes/editar')) return 'IDENTIDAD DEL CLUB';
  if (ruta.startsWith('/clubes/nuevo')) return 'CREAR CLUB';
  if (ruta.startsWith('/clubes')) return 'MIS CLUBES';
  if (ruta.startsWith('/perfil/verificacion')) return 'VERIFICACIÓN DE IDENTIDAD';
  if (ruta.startsWith('/perfil')) return 'PERFIL Y CARNET';
  return 'PANEL PRINCIPAL';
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

  const [fija, setFija] = useState(true);
  const [hoverExpandida, setHoverExpandida] = useState(false);
  const [abiertaMovil, setAbiertaMovil] = useState(false);
  const [modoTema, setModoTema] = useState<ModoTemaPrivado>(temaInicialModo);

  // Hidratar preferencias guardadas y escuchar actualizaciones desde el personalizador
  useEffect(() => {
    const sidebarGuardada = localStorage.getItem(CLAVE_SIDEBAR);
    if (sidebarGuardada === 'false') setFija(false);

    const temaGuardado = localStorage.getItem(CLAVE_TEMA_MODO) as ModoTemaPrivado | null;
    if (temaGuardado === 'oscuro' || temaGuardado === 'claro') {
      setModoTema(temaGuardado);
    } else if (temaGuardado === 'personalizado' && clubActivo) {
      setModoTema('personalizado');
    }

    const alCambiarExterno = (ev: Event) => {
      const detalle = (ev as CustomEvent<ModoTemaPrivado>).detail;
      if (detalle === 'claro' || detalle === 'oscuro' || (detalle === 'personalizado' && clubActivo)) {
        setModoTema(detalle);
        localStorage.setItem(CLAVE_TEMA_MODO, detalle);
        document.cookie = `kancha_modo_tema=${detalle}; path=/; max-age=31536000; SameSite=Lax`;
      }
    };
    window.addEventListener('kancha:modo-tema', alCambiarExterno);
    return () => window.removeEventListener('kancha:modo-tema', alCambiarExterno);
  }, [clubActivo]);

  // Sincronizar modo (claro / oscuro / personalizado) sobre el documento completo
  useEffect(() => {
    const efectivo: ModoTemaPrivado =
      !clubActivo && modoTema === 'personalizado' ? 'oscuro' : modoTema;
    document.documentElement.setAttribute('data-tema-privado', efectivo);
  }, [modoTema, clubActivo]);

  // Cerrar drawer móvil al navegar
  useEffect(() => {
    setAbiertaMovil(false);
  }, [ruta]);

  function alternarFija() {
    const siguiente = !fija;
    setFija(siguiente);
    localStorage.setItem(CLAVE_SIDEBAR, String(siguiente));
    if (!siguiente) setHoverExpandida(false);
  }

  function seleccionarModoTema(nuevoModo: ModoTemaPrivado) {
    setModoTema(nuevoModo);
    localStorage.setItem(CLAVE_TEMA_MODO, nuevoModo);
    document.cookie = `kancha_modo_tema=${nuevoModo}; path=/; max-age=31536000; SameSite=Lax`;
  }

  const expandida = fija || hoverExpandida;
  const esOnboarding = ruta.startsWith('/completar-perfil') || ruta.startsWith('/verificar-correo');
  const tituloRuta = tituloPorRuta(ruta);
  const modoEfectivo: ModoTemaPrivado =
    !clubActivo && modoTema === 'personalizado' ? 'oscuro' : modoTema;
  const esOscuroLogo =
    modoEfectivo === 'oscuro' || (modoEfectivo === 'personalizado' && temaInicialOscuro);

  // Al iniciar sesión por primera vez con Google o verificar correo, no mostramos menú lateral ni barra de navegación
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

  const itemsPrincipales = [
    { href: '/', etiqueta: 'Inicio', icono: IconoInicio, activo: ruta === '/' },
    { href: '/perfil', etiqueta: 'Mi Perfil y Carnet', icono: IconoPerfil, activo: ruta === '/perfil' },
  ];

  const itemsClub = clubActivo
    ? [
        {
          href: '/clubes/categorias',
          etiqueta: 'Categorías',
          icono: IconoCategorias,
          activo: ruta.startsWith('/clubes/categorias'),
        },
        {
          href: '/clubes/plantilla',
          etiqueta: 'Plantilla',
          icono: IconoPlantilla,
          activo: ruta.startsWith('/clubes/plantilla'),
        },
        {
          href: '/clubes/alineaciones',
          etiqueta: 'Alineaciones',
          icono: IconoAlineaciones,
          activo: ruta.startsWith('/clubes/alineaciones'),
        },
        ...(clubActivo.esPropietario
          ? [
              {
                href: '/clubes/editar',
                etiqueta: 'Club y Colores',
                icono: IconoAjustes,
                activo: ruta.startsWith('/clubes/editar'),
              },
            ]
          : []),
      ]
    : [
        {
          href: '/clubes/nuevo',
          etiqueta: 'Crear mi club',
          icono: IconoClub,
          activo: ruta.startsWith('/clubes/nuevo'),
        },
      ];

  return (
    <div
      className={`kancha-shell${fija ? ' sidebar-fija' : ''}${expandida ? ' sidebar-expandida' : ' sidebar-compacta'}${abiertaMovil ? ' movil-abierta' : ''}`}
      data-tema-privado={modoEfectivo}
    >
      {/* Fondo oscuro en móvil cuando se abre el drawer */}
      {abiertaMovil && (
        <div
          className="kancha-backdrop"
          onClick={() => setAbiertaMovil(false)}
          aria-hidden="true"
        />
      )}

      {/* SIDEBAR FIJA Y DESPLEGABLE */}
      <aside
        className="kancha-sidebar"
        aria-label="Navegación principal"
        onMouseEnter={() => {
          if (!fija) setHoverExpandida(true);
        }}
        onMouseLeave={() => {
          if (!fija) setHoverExpandida(false);
        }}
      >
        <div className="kancha-sidebar__cinta" aria-hidden="true" />

        {/* Marca superior personalizable: si hay club activo usa su escudo y nombre; si no, marca Kancha */}
        <div className="kancha-sidebar__marca">
          {clubActivo ? (
            <Link
              href="/"
              className="kancha-sidebar__club-marca"
              title={clubActivo.nombre}
            >
              <div className="kancha-sidebar__club-escudo">
                {clubActivo.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={clubActivo.logoUrl} alt={clubActivo.nombre} />
                ) : (
                  <span>{clubActivo.nombre.slice(0, 1).toUpperCase()}</span>
                )}
              </div>
              {(expandida || abiertaMovil) && (
                <div className="kancha-sidebar__club-info">
                  <strong className="kancha-titulo-equipo">{clubActivo.nombre}</strong>
                  <span>{clubActivo.deporte.toUpperCase()}{clubActivo.ciudad ? ` · ${clubActivo.ciudad.toUpperCase()}` : ''}</span>
                </div>
              )}
            </Link>
          ) : (
            <Link href="/" className="kancha-sidebar__logo-enlace" title="KANCHA">
              {expandida || abiertaMovil ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={esOscuroLogo ? '/kancha-wordmark-claro.png' : '/kancha-wordmark-oscuro.png'}
                  alt="KANCHA"
                  className="kancha-sidebar__wordmark"
                />
              ) : (
                <IconoKanchaK className="kancha-sidebar__monograma" />
              )}
            </Link>
          )}
        </div>

        {/* Menú de navegación por secciones */}
        <nav className="kancha-sidebar__nav">
          <div className="kancha-sidebar__grupo">
            {(expandida || abiertaMovil) && (
              <span className="kancha-sidebar__titulo-grupo">GENERAL</span>
            )}
            {itemsPrincipales.map((item) => {
              const Icono = item.icono;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`kancha-sidebar__item${item.activo ? ' activo' : ''}`}
                  title={!expandida && !abiertaMovil ? item.etiqueta : undefined}
                >
                  <span className="kancha-sidebar__icono">
                    <Icono />
                  </span>
                  {(expandida || abiertaMovil) && (
                    <span className="kancha-sidebar__texto">{item.etiqueta}</span>
                  )}
                </Link>
              );
            })}
          </div>

          <div className="kancha-sidebar__grupo">
            {(expandida || abiertaMovil) && (
              <span className="kancha-sidebar__titulo-grupo">GESTIÓN DEPORTIVA</span>
            )}
            {itemsClub.map((item) => {
              const Icono = item.icono;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`kancha-sidebar__item${item.activo ? ' activo' : ''}`}
                  title={!expandida && !abiertaMovil ? item.etiqueta : undefined}
                >
                  <span className="kancha-sidebar__icono">
                    <Icono />
                  </span>
                  {(expandida || abiertaMovil) && (
                    <span className="kancha-sidebar__texto">{item.etiqueta}</span>
                  )}
                </Link>
              );
            })}
          </div>
        </nav>

        {/* Pie del sidebar: atribución sutil Kancha cuando hay club personalizado y Cerrar Sesión */}
        <div className="kancha-sidebar__pie">
          {clubActivo && (expandida || abiertaMovil) && (
            <span className="kancha-sidebar__atribucion">Impulsado por Kancha</span>
          )}

          <form action={cerrarSesion} style={{ width: '100%' }}>
            <button
              type="submit"
              className="kancha-sidebar__item kancha-sidebar__boton kancha-sidebar__salir"
              title={!expandida && !abiertaMovil ? 'Cerrar sesión' : undefined}
            >
              <span className="kancha-sidebar__icono">
                <IconoSalir />
              </span>
              {(expandida || abiertaMovil) && (
                <span className="kancha-sidebar__texto">Cerrar sesión</span>
              )}
            </button>
          </form>
        </div>
      </aside>

      {/* CONTENIDO PRINCIPAL CON HEADER FIJO */}
      <div className="kancha-shell__cuerpo">
        <header className="kancha-header">
          <div className="kancha-header__izq">
            <button
              type="button"
              className="kancha-header__menu-btn escritorio"
              onClick={alternarFija}
              title={fija ? 'Contraer barra lateral' : 'Fijar barra lateral abierta'}
              aria-label={fija ? 'Contraer barra lateral' : 'Fijar barra lateral abierta'}
            >
              <IconoPanelFijar fijo={fija} />
            </button>

            <div className="kancha-header__titulo">
              <IconoBalon className="kancha-header__balon" />
              <span>{tituloRuta}</span>
            </div>
          </div>

          <div className="kancha-header__der">
            <SelectorClub clubes={clubes} clubActivoId={clubActivo?.id} />

            {/* 3 Modos de apariencia: Claro, Oscuro y Personalizado (paleta de colores del club) */}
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
              {clubActivo && (
                <button
                  type="button"
                  className={`kancha-modo-btn${modoEfectivo === 'personalizado' ? ' activo' : ''}`}
                  onClick={() => seleccionarModoTema('personalizado')}
                  title={`Modo Personalizado (${clubActivo.nombre})`}
                  aria-label="Modo Personalizado del Club"
                  aria-pressed={modoEfectivo === 'personalizado'}
                >
                  <IconoPaleta width={15} height={15} />
                </button>
              )}
            </div>

            <MenuUsuario perfil={perfil} />
          </div>
        </header>

        <div className="kancha-shell__contenido">{children}</div>
      </div>

      {/* Marca de agua transparente de Kancha fija abajo a la derecha */}
      <div className="kancha-marca-agua" aria-hidden="true">
        <IconoKanchaK width={18} height={18} />
        <span>KANCHA</span>
      </div>

      <NavegacionInferior tieneClub={Boolean(clubActivo)} />
    </div>
  );
}
