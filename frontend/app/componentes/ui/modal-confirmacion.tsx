'use client';

import type { ReactNode } from 'react';
import { BotonDeportivo } from './boton-deportivo';
import { ModalKancha } from './modal-kancha';

interface ModalConfirmacionProps {
  abierto: boolean;
  alCerrar: () => void;
  alConfirmar: () => void | Promise<void>;
  etiqueta?: string;
  titulo: string;
  mensaje: ReactNode;
  detalle?: string;
  textoConfirmar?: string;
  textoCargando?: string;
  cargando?: boolean;
  variante?: 'normal' | 'peligro';
}

export function ModalConfirmacion({
  abierto,
  alCerrar,
  alConfirmar,
  etiqueta = 'CONFIRMAR ACCIÓN',
  titulo,
  mensaje,
  detalle,
  textoConfirmar = 'Confirmar',
  textoCargando = 'Procesando',
  cargando = false,
  variante = 'peligro',
}: ModalConfirmacionProps) {
  return (
    <ModalKancha
      abierto={abierto}
      alCerrar={alCerrar}
      etiqueta={etiqueta}
      titulo={titulo}
      ariaLabel={titulo}
      variante={variante}
      deshabilitarCerrar={cargando}
    >
      <div className="flex flex-col gap-3">
        <p className="m-0 text-sm leading-relaxed text-[var(--texto)]">{mensaje}</p>

        {detalle && (
          <p className="m-0 border border-[var(--borde)] bg-[var(--fondo)] px-3 py-2 text-xs text-[var(--texto-suave)]">
            {detalle}
          </p>
        )}

        <div className="kancha-modal-pie">
          <button
            type="button"
            onClick={alCerrar}
            className="boton boton-secundario boton-chico"
            disabled={cargando}
          >
            Cancelar
          </button>
          <BotonDeportivo
            type="button"
            onClick={alConfirmar}
            cargando={cargando}
            texto={textoConfirmar}
            textoCargando={textoCargando}
            className={`boton boton-chico${variante === 'peligro' ? ' boton-peligro' : ''}`}
          />
        </div>
      </div>
    </ModalKancha>
  );
}
