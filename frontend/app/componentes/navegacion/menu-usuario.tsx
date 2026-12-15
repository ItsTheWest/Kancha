'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import type { Perfil } from '../../../lib/api';
import { cerrarSesion } from '../../acciones/auth';
import {
  IconoAlerta,
  IconoCheck,
  IconoClub,
  IconoPerfil,
  IconoSalir,
} from '../deporte/iconos-deporte';

interface Props {
  perfil: Perfil;
  puedeGestionar?: boolean;
}

export function MenuUsuario({ perfil, puedeGestionar = true }: Props) {
  const [abierto, setAbierto] = useState(false);
  const contenedorRef = useRef<HTMLDivElement>(null);

  const verificado = perfil.estadoVerificacion === 'verificado';

  useEffect(() => {
    function manejarPointerExterior(e: PointerEvent) {
      if (contenedorRef.current && !contenedorRef.current.contains(e.target as Node)) {
        setAbierto(false);
      }
    }
    function manejarTecla(e: KeyboardEvent) {
      if (e.key === 'Escape') setAbierto(false);
    }
    function manejarOtroMenu(e: Event) {
      const origen = (e as CustomEvent<string>).detail;
      if (origen !== 'usuario') setAbierto(false);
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

  const alternarMenu = () => {
    setAbierto((prev) => {
      const proximo = !prev;
      if (proximo) {
        window.dispatchEvent(new CustomEvent('kancha:menu-abierto', { detail: 'usuario' }));
      }
      return proximo;
    });
  };

  return (
    <div ref={contenedorRef} className="kancha-menu-ancla">
      <button
        type="button"
        onClick={alternarMenu}
        className={`kancha-menu-usuario__avatar${abierto ? ' abierto' : ''}`}
        title={`${perfil.nombres} ${perfil.apellidos}`}
        aria-label={`Menú de ${perfil.nombres} ${perfil.apellidos}`}
        aria-expanded={abierto}
        aria-haspopup="menu"
      >
        {perfil.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={perfil.avatarUrl}
            alt={perfil.nombres}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        ) : (
          perfil.nombres?.[0]?.toUpperCase() || 'U'
        )}
      </button>

      {abierto && (
        <div
          className="kancha-popover kancha-popover--usuario"
          role="menu"
          aria-label="Menú de usuario"
        >
          <div className="kancha-popover__cinta" aria-hidden="true" />

          <div className="kancha-popover__ficha-usuario">
            <div className="kancha-popover__avatar-mini" aria-hidden="true">
              {perfil.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={perfil.avatarUrl} alt="" />
              ) : (
                perfil.nombres?.[0]?.toUpperCase() || 'U'
              )}
            </div>
            <div className="kancha-popover__datos-usuario">
              <strong className="kancha-popover__nombre-usuario">
                {perfil.nombres} {perfil.apellidos}
              </strong>
              <span className="kancha-popover__correo-usuario">{perfil.correo}</span>
              <div className="kancha-popover__badges">
                <span className="kancha-popover__codigo">#{perfil.codigoPublico}</span>
                <span className={`kancha-popover__estado${verificado ? ' ok' : ' alerta'}`}>
                  {verificado ? <IconoCheck width={11} height={11} /> : <IconoAlerta width={11} height={11} />}
                  <span>{verificado ? 'Verificada' : 'Sin verificar'}</span>
                </span>
              </div>
            </div>
          </div>

          <div className="kancha-popover__acciones">
            <Link
              href="/perfil"
              role="menuitem"
              onClick={() => setAbierto(false)}
              className="kancha-popover__enlace"
            >
              <span className="kancha-popover__icono-caja">
                <IconoPerfil width={15} height={15} />
              </span>
              <span>Mi Perfil y Clubes</span>
            </Link>

            {puedeGestionar && (
              <Link
                href="/clubes"
                role="menuitem"
                onClick={() => setAbierto(false)}
                className="kancha-popover__enlace"
              >
                <span className="kancha-popover__icono-caja">
                  <IconoClub width={15} height={15} />
                </span>
                <span>Gestionar club</span>
              </Link>
            )}
          </div>

          <div className="kancha-popover__divisor" />

          <div className="kancha-popover__pie">
            <form action={cerrarSesion}>
              <button
                type="submit"
                role="menuitem"
                className="kancha-popover__enlace kancha-popover__enlace--peligro"
              >
                <span className="kancha-popover__icono-caja">
                  <IconoSalir width={15} height={15} />
                </span>
                <span>Cerrar sesión</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
