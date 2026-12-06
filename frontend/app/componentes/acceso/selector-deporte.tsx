'use client';

import type { CSSProperties } from 'react';
import { IconoCheck } from '../deporte/iconos-deporte';
import {
  OPCIONES_DEPORTES,
  PelotaDeporteSVG,
  type DeporteOpcion,
} from '../deporte/pelota-deporte';

export { etiquetaDeporte, OPCIONES_DEPORTES, PelotaDeporteSVG } from '../deporte/pelota-deporte';
export type { DeporteOpcion, InfoDeporte } from '../deporte/pelota-deporte';

interface SelectorDeporteProps {
  name?: string;
  valor: string;
  alCambiar: (valor: DeporteOpcion) => void;
  conError?: boolean;
  ariaLabel?: string;
}

export function SelectorDeporte({
  name = 'deporte',
  valor,
  alCambiar,
  conError = false,
  ariaLabel = 'Deporte principal',
}: SelectorDeporteProps) {
  return (
    <div
      className={`selector-deporte${conError ? ' con-error' : ''}`}
      role="radiogroup"
      aria-label={ariaLabel}
    >
      <input type="hidden" name={name} value={valor} />
      {OPCIONES_DEPORTES.map((opcion) => {
        const activo = valor === opcion.valor;
        const esOtro = opcion.valor === 'otro';
        return (
          <button
            key={opcion.valor}
            type="button"
            role="radio"
            aria-checked={activo}
            onClick={() => alCambiar(opcion.valor)}
            style={{ '--deporte-acento': opcion.acento } as CSSProperties}
            className={`selector-deporte__boton${activo ? ' activo' : ''}${esOtro ? ' selector-deporte__boton--ancho' : ''}`}
          >
            <span className="selector-deporte__escenario">
              <PelotaDeporteSVG deporte={opcion.valor} size={esOtro ? 26 : 34} />
            </span>

            <span className="selector-deporte__info">
              <strong>{opcion.nombre}</strong>
              <small>{opcion.sub}</small>
            </span>

            <span className="selector-deporte__marca" aria-hidden="true">
              {activo && <IconoCheck width={12} height={12} />}
            </span>
          </button>
        );
      })}
    </div>
  );
}
