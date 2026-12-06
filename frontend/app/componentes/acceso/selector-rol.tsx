'use client';

import { IconoBalon, IconoCheck, IconoClub } from '../deporte/iconos-deporte';

export type RolUsuario = 'jugador' | 'propietario';

interface SelectorRolProps {
  name?: string;
  valor: string;
  alCambiar: (valor: RolUsuario) => void;
  conError?: boolean;
  ariaLabel?: string;
}

const OPCIONES: Array<{
  valor: RolUsuario;
  etiqueta: string;
  detalle: string;
  Icono: typeof IconoBalon;
}> = [
  {
    valor: 'jugador',
    etiqueta: 'Jugador',
    detalle: 'Atleta',
    Icono: IconoBalon,
  },
  {
    valor: 'propietario',
    etiqueta: 'Propietario',
    detalle: 'Club',
    Icono: IconoClub,
  },
];

export function SelectorRol({
  name = 'rol',
  valor,
  alCambiar,
  conError = false,
  ariaLabel = 'Tipo de usuario en la plataforma',
}: SelectorRolProps) {
  return (
    <div
      className={`selector-rol${conError ? ' con-error' : ''}`}
      role="radiogroup"
      aria-label={ariaLabel}
    >
      <input type="hidden" name={name} value={valor} />
      {OPCIONES.map(({ valor: opcionValor, etiqueta, detalle, Icono }) => {
        const activo = valor === opcionValor;
        return (
          <button
            key={opcionValor}
            type="button"
            role="radio"
            aria-checked={activo}
            onClick={() => alCambiar(opcionValor)}
            className={`selector-rol__boton${activo ? ' activo' : ''}`}
          >
            <span className="selector-rol__icono">
              <Icono width={18} height={18} />
            </span>
            <span className="selector-rol__texto">
              <strong>{etiqueta}</strong>
              <small>{detalle}</small>
            </span>
            <span className="selector-rol__marca" aria-hidden="true">
              {activo && <IconoCheck width={14} height={14} />}
            </span>
          </button>
        );
      })}
    </div>
  );
}
