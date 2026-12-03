'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import type { ClubItem, Perfil } from '../../lib/api';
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
  IconoMenu,
  IconoPanelFijar,
  IconoPerfil,
  IconoPlantilla,
  IconoSalir,
  IconoSol,
  IconoVerificacion,
} from './iconos-deporte';
import { MenuUsuario } from './menu-usuario';
import { SelectorClub } from './selector-club';

interface ShellPrivadoProps {
  perfil: Perfil;
  clubes: ClubItem[];
  clubActivo: ClubItem | null;
  temaInicialOscuro: boolean;
  children: ReactNode;
}

const CLAVE_SIDEBAR = 'kancha-sidebar-fija';
const CLAVE_TEMA_MODO = 'kancha-tema-sistema';

function tituloPorRuta(ruta: string): string {
  if (ruta === '/') return 'Panel Principal';
  if (ruta.startsWith('/clubes/categorias')) return 'Categorías';
  if (ruta.startsWith('/clubes/plantilla')) return 'Plantilla';
  if (ruta.startsWith('/clubes/alineaciones')) return 'Alineaciones';
  if (ruta.startsWith('/clubes/editar')) return 'Identidad del Club';
  if (ruta.startsWith('/clubes/nuevo')) return 'Crear Club';
  if (ruta.startsWith('/perfil/verificacion')) return 'Verificación';
  if (ruta.startsWith('/perfil')) return 'Perfil y Carnet';
  return 'Kancha';
}

export function ShellPrivado({
  perfil,
  clubes,
  clubActivo,
  temaInicialOscuro,
  children,
}: ShellPrivadoProps) {
  const ruta = usePathname();

  const [fija, setFija] = useState(true);
  const [hoverExpandida, setHoverExpandida] = useState(false);
  const [abiertaMovil, setAbiertaMovil] = useState(false);
  const [temaOscuro, setTemaOscuro] = useState(temaInicialOscuro);

  // Hidratar preferencias guardadas o tema del sistema operativo
  useEffect(() => {
    const sidebarGuardada = localStorage.getItem(CLAVE_SIDEBAR);
    if (sidebarGuardada === 'false') setFija(false);

    const temaGuardado = localStorage.getItem(CLAVE_TEMA_MODO);
    if (temaGuardado === 'oscuro') {
      setTemaOscuro(true);
    } else if (temaGuardado === 'claro') {
      setTemaOscuro(false);
    } else {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      setTemaOscuro(mq.matches);
      const escucharSistema = (e: MediaQueryListEvent) => {
        if (!localStorage.getItem(CLAVE_TEMA_MODO)) {
          setTemaOscuro(e.matches);
        }
      };
      mq.addEventListener('change', escucharSistema);
      return () => mq.removeEventListener('change', escucharSistema);
    }
  }, []);

  // Sincronizar tema del sistema (oscuro / claro) sobre el documento manteniendo los colores principales
  useEffect(() => {
    const modo = temaOscuro ? 'oscuro' : 'claro';
    document.documentElement.setAttribute('data-tema-privado', modo);
  }, [temaOscuro]);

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

  function alternarTema() {
    const siguiente = !temaOscuro;
    setTemaOscuro(siguiente);
    localStorage.setItem(CLAVE_TEMA_MODO, siguiente ? 'oscuro' : 'claro');
  }

  const expandida = fija || hoverExpandida;
  const verificado = perfil.estadoVerificacion === 'verificado';
  const tituloRuta = tituloPorRuta(ruta);

  const itemsPrincipales = [
    { href: '/', etiqueta: 'Inicio', icono: IconoInicio, activo: ruta === '/' },
    { href: '/perfil', etiqueta: 'Mi Perfil y Carnet', icono: IconoPerfil, activo: ruta === '/perfil' },
    {
      href: '/perfil/verificacion',
      etiqueta: 'Verificación',
      icono: IconoVerificacion,
      activo: ruta.startsWith('/perfil/verificacion'),
      badge: verificado ? 'Oficial' : 'Pendiente',
      badgeOk: verificado,
    },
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
      data-tema-privado={temaOscuro ? 'oscuro' : 'claro'}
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

        {/* Marca superior: letra K colapsada, logo completo desplegada */}
        <div className="kancha-sidebar__marca">
          <Link href="/" className="kancha-sidebar__logo-enlace" title="Kancha">
            {expandida || abiertaMovil ? (
              <img
                src={temaOscuro ? '/kancha-wordmark-claro.png' : '/kancha-wordmark-oscuro.png'}
                alt="Kancha"
                className="kancha-sidebar__wordmark"
              />
            ) : (
              <IconoKanchaK className="kancha-sidebar__monograma" />
            )}
          </Link>

          {(expandida || abiertaMovil) && (
            <button
              type="button"
              onClick={alternarFija}
              className="kancha-sidebar__pin"
              title={fija ? 'Desfijar barra lateral' : 'Fijar barra lateral'}
              aria-label={fija ? 'Desfijar barra lateral' : 'Fijar barra lateral'}
            >
              <IconoPanelFijar fijo={fija} />
            </button>
          )}
        </div>

        {/* Tarjeta compacta del club activo */}
        {clubActivo && (
          <div className="kancha-sidebar__club">
            <div className="kancha-sidebar__club-escudo">
              {clubActivo.logoUrl ? (
                <img src={clubActivo.logoUrl} alt={clubActivo.nombre} />
              ) : (
                <span>{clubActivo.nombre.slice(0, 1).toUpperCase()}</span>
              )}
            </div>
            {(expandida || abiertaMovil) && (
              <div className="kancha-sidebar__club-info">
                <strong>{clubActivo.nombre}</strong>
                <span>{clubActivo.deporte.toUpperCase()}{clubActivo.ciudad ? ` · ${clubActivo.ciudad}` : ''}</span>
              </div>
            )}
          </div>
        )}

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
                    <>
                      <span className="kancha-sidebar__texto">{item.etiqueta}</span>
                      {'badge' in item && item.badge && (
                        <span className={`kancha-sidebar__badge${item.badgeOk ? ' ok' : ' alerta'}`}>
                          {item.badge}
                        </span>
                      )}
                    </>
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

        {/* Pie del sidebar: Tema y Cerrar Sesión */}
        <div className="kancha-sidebar__pie">
          <button
            type="button"
            onClick={alternarTema}
            className="kancha-sidebar__item kancha-sidebar__boton"
            title={temaOscuro ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
          >
            <span className="kancha-sidebar__icono">
              {temaOscuro ? <IconoSol /> : <IconoLuna />}
            </span>
            {(expandida || abiertaMovil) && (
              <span className="kancha-sidebar__texto">
                {temaOscuro ? 'Modo claro' : 'Modo oscuro'}
              </span>
            )}
          </button>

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
              className="kancha-header__menu-btn movil"
              onClick={() => setAbiertaMovil((prev) => !prev)}
              aria-label="Abrir menú lateral"
            >
              <IconoMenu />
            </button>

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
            <button
              type="button"
              className="kancha-header__tema-btn"
              onClick={alternarTema}
              title={temaOscuro ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
              aria-label={temaOscuro ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            >
              {temaOscuro ? <IconoSol /> : <IconoLuna />}
            </button>
            <MenuUsuario perfil={perfil} />
          </div>
        </header>

        <div className="kancha-shell__contenido">{children}</div>
      </div>
    </div>
  );
}
