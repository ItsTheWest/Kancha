'use client';

import { useEffect, useState, type ReactNode } from 'react';

interface ModalKanchaProps {
  abierto: boolean;
  alCerrar: () => void;
  etiqueta?: string;
  titulo: string;
  ariaLabel?: string;
  ancho?: 'normal' | 'ancha';
  variante?: 'normal' | 'peligro';
  deshabilitarCerrar?: boolean;
  children: ReactNode;
}

const DURACION_SALIDA_MS = 210;

export function ModalKancha({
  abierto,
  alCerrar,
  etiqueta,
  titulo,
  ariaLabel,
  ancho = 'normal',
  variante = 'normal',
  deshabilitarCerrar = false,
  children,
}: ModalKanchaProps) {
  const [montado, setMontado] = useState(abierto);
  const [saliendo, setSaliendo] = useState(false);

  useEffect(() => {
    if (abierto) {
      setMontado(true);
      setSaliendo(false);
      return;
    }

    if (!montado) return;
    setSaliendo(true);
    const timer = window.setTimeout(() => {
      setMontado(false);
      setSaliendo(false);
    }, DURACION_SALIDA_MS);

    return () => window.clearTimeout(timer);
  }, [abierto, montado]);

  useEffect(() => {
    if (!abierto || deshabilitarCerrar) return;
    const alPresionarEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        alCerrar();
      }
    };
    window.addEventListener('keydown', alPresionarEsc);
    return () => window.removeEventListener('keydown', alPresionarEsc);
  }, [abierto, deshabilitarCerrar, alCerrar]);

  if (!montado) return null;

  return (
    <div
      className={`kancha-modal-backdrop${saliendo ? ' saliendo' : ' entrando'}`}
      onClick={(e) => {
        if (e.target === e.currentTarget && !deshabilitarCerrar) {
          alCerrar();
        }
      }}
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel || titulo}
    >
      <div
        className={`kancha-modal-caja${ancho === 'ancha' ? ' kancha-modal-caja--ancha' : ''}${variante === 'peligro' ? ' kancha-modal-caja--peligro' : ''}${saliendo ? ' saliendo' : ' entrando'}`}
      >
        <div className="kancha-modal-cabecera">
          <div>
            {etiqueta && <span className="kancha-panel__etiqueta">{etiqueta}</span>}
            <h2 className="kancha-titulo-equipo kancha-panel__titulo">{titulo}</h2>
          </div>
          <button
            type="button"
            onClick={alCerrar}
            className="kancha-modal-cerrar"
            aria-label="Cerrar modal"
            disabled={deshabilitarCerrar}
          >
            ×
          </button>
        </div>

        {children}
      </div>
    </div>
  );
}
