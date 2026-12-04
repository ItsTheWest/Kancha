'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import type { ClubItem } from '../../lib/api';
import { calcularContrasteTexto } from '../../lib/tema';
import { cambiarClubActivo } from '../acciones/clubes';
import { AnimacionTema } from './animacion-tema';
import { IconoAjustes, IconoCheck } from './iconos-deporte';

interface SelectorClubProps {
  clubes: ClubItem[];
  clubActivoId?: string;
}

export function SelectorClub({ clubes, clubActivoId }: SelectorClubProps) {
  const router = useRouter();
  const [desplegado, setDesplegado] = useState(false);
  const [modalProAbierto, setModalProAbierto] = useState(false);
  const [clubCambiando, setClubCambiando] = useState<ClubItem | null>(null);
  const contenedorRef = useRef<HTMLDivElement>(null);

  const clubActual = clubes.find((c) => c.id === clubActivoId) || clubes[0] || null;
  const tieneClubPropio = clubes.some((c) => c.esPropietario);

  useEffect(() => {
    function manejarPointerExterior(e: PointerEvent) {
      if (contenedorRef.current && !contenedorRef.current.contains(e.target as Node)) {
        setDesplegado(false);
      }
    }
    function manejarTecla(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setDesplegado(false);
        setModalProAbierto(false);
      }
    }
    function manejarOtroMenu(e: Event) {
      const origen = (e as CustomEvent<string>).detail;
      if (origen !== 'club') setDesplegado(false);
    }

    document.addEventListener('pointerdown', manejarPointerExterior);
    document.addEventListener('keydown', manejarTecla);
    window.addEventListener('kancha:menu-abierto', manejarOtroMenu);
    return () => {
      document.removeEventListener('pointerdown', manejarPointerExterior);
      document.removeEventListener('keydown', manejarTecla);
      window.removeEventListener('kancha:menu-abierto', manejarOtroMenu);
    };
  }, []);

  const alternarDesplegable = () => {
    setDesplegado((prev) => {
      const proximo = !prev;
      if (proximo) {
        window.dispatchEvent(new CustomEvent('kancha:menu-abierto', { detail: 'club' }));
      }
      return proximo;
    });
  };

  const alSeleccionarClub = (id: string) => {
    setDesplegado(false);
    if (id === clubActual?.id) return;

    const proximoClub = clubes.find((c) => c.id === id);
    if (proximoClub) {
      setClubCambiando(proximoClub);
    }
  };

  const finalizarCambioClub = async () => {
    if (!clubCambiando) return;
    const id = clubCambiando.id;
    await cambiarClubActivo(id);
    setClubCambiando(null);
    router.refresh();
  };

  const alIntentarCrear = () => {
    setDesplegado(false);
    if (tieneClubPropio) {
      setModalProAbierto(true);
    } else {
      router.push('/clubes/nuevo');
    }
  };

  if (clubes.length === 0) {
    return (
      <Link
        href="/clubes/nuevo"
        className="boton boton-chico"
        style={{
          textDecoration: 'none',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.4rem',
          fontSize: '0.8rem',
        }}
      >
        <span>+</span> Crear mi club
      </Link>
    );
  }

  return (
    <div ref={contenedorRef} className="kancha-menu-ancla">
      {/* Animación de carga cinemática al alternar club activo */}
      <AnimacionTema
        activo={clubCambiando !== null}
        nombreClub={clubCambiando?.nombre || ''}
        logoUrl={clubCambiando?.logoUrl || undefined}
        colorPrimario={clubCambiando?.colorPrimario || '#e10600'}
        colorAcento={clubCambiando?.colorAcento || '#ff4a42'}
        alTerminar={finalizarCambioClub}
      />

      {/* Botón Trigger */}
      <button
        type="button"
        onClick={alternarDesplegable}
        className={`kancha-selector-club__btn${desplegado ? ' abierto' : ''}`}
        title="Cambiar de club"
        aria-expanded={desplegado}
        aria-haspopup="menu"
      >
        {clubActual?.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={clubActual.logoUrl}
            alt=""
            className="kancha-selector-club__logo"
          />
        ) : (
          <span
            className="kancha-selector-club__inicial"
            style={{
              backgroundColor: clubActual?.colorPrimario ?? 'var(--ok)',
              color: calcularContrasteTexto(clubActual?.colorPrimario ?? '#e10600'),
            }}
          >
            {clubActual?.nombre.slice(0, 1).toUpperCase()}
          </span>
        )}
        <span className="kancha-titulo-equipo kancha-selector-club__nombre">
          {clubActual?.nombre}
        </span>
        <span className="kancha-selector-club__flecha" aria-hidden="true">▾</span>
      </button>

      {/* Panel Desplegable orientado hacia la izquierda */}
      {desplegado && (
        <div
          className="kancha-popover kancha-popover--club"
          role="menu"
          aria-label="Selector de clubes"
        >
          <div className="kancha-popover__cinta" aria-hidden="true" />

          <div className="kancha-popover__cabecera-club">
            <span className="kancha-popover__etiqueta">MIS CLUBES</span>
            <span className="kancha-popover__contador">{clubes.length}</span>
          </div>

          <div className="kancha-popover__lista">
            {clubes.map((c) => {
              const esActivo = c.id === clubActual?.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={esActivo}
                  onClick={() => alSeleccionarClub(c.id)}
                  className={`kancha-popover__club-item${esActivo ? ' activo' : ''}`}
                >
                  <div className="kancha-popover__club-izq">
                    {c.logoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={c.logoUrl} alt="" className="kancha-popover__club-logo" />
                    ) : (
                      <span
                        className="kancha-popover__club-emblema"
                        style={{
                          backgroundColor: c.colorPrimario,
                          color: calcularContrasteTexto(c.colorPrimario),
                        }}
                      >
                        {c.nombre.slice(0, 1).toUpperCase()}
                      </span>
                    )}
                    <div className="kancha-popover__club-meta">
                      <strong className="kancha-titulo-equipo">{c.nombre}</strong>
                      <span>
                        {c.deporte.toUpperCase()} · {c.esPropietario ? 'Propietario' : 'Miembro'}
                      </span>
                    </div>
                  </div>
                  {esActivo && (
                    <span className="kancha-popover__check" aria-hidden="true">
                      <IconoCheck width={13} height={13} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="kancha-popover__divisor" />

          <div className="kancha-popover__acciones">
            {clubActual?.esPropietario && (
              <Link
                href="/clubes/editar"
                role="menuitem"
                onClick={() => setDesplegado(false)}
                className="kancha-popover__enlace"
              >
                <span className="kancha-popover__icono-caja">
                  <IconoAjustes width={14} height={14} />
                </span>
                <span>Modificar club activo</span>
              </Link>
            )}

            <button
              type="button"
              role="menuitem"
              onClick={alIntentarCrear}
              className="kancha-popover__enlace kancha-popover__enlace--acento"
            >
              <span className="kancha-popover__icono-caja">+</span>
              <span>Crear nuevo club</span>
            </button>
          </div>
        </div>
      )}

      {/* Modal Informativo de Plan Gratuito / PRO */}
      {modalProAbierto && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalProAbierto(false);
          }}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.75)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
            zIndex: 250,
          }}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="tarjeta"
            style={{
              width: '100%',
              maxWidth: '26rem',
              background: 'var(--superficie)',
              border: '1px solid var(--borde)',
              borderRadius: '0.75rem',
              padding: '1.5rem',
            }}
          >
            <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.1rem', color: 'var(--texto)', textTransform: 'none' }}>
              Límite de Clubes del Plan
            </h2>
            <p style={{ fontSize: '0.88rem', color: 'var(--texto-suave)', lineHeight: 1.5, margin: '0 0 1.25rem' }}>
              Tu cuenta ya posee el club <strong>{clubActual?.nombre}</strong>. En el plan gratuito se incluye la administración de <strong>1 club propio</strong>.
            </p>
            <div
              style={{
                background: 'rgba(62, 207, 142, 0.08)',
                border: '1px solid var(--ok)',
                borderRadius: '0.5rem',
                padding: '0.75rem',
                fontSize: '0.8rem',
                color: 'var(--ok)',
                marginBottom: '1.25rem',
              }}
            >
              La gestión multiclub desde una misma cuenta estará disponible con los planes PRO. Para crear otro club sin costo puedes iniciar sesión con una cuenta adicional.
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
              <button
                type="button"
                onClick={() => setModalProAbierto(false)}
                className="boton boton-secundario"
                style={{ width: 'auto', padding: '0.5rem 1rem' }}
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
