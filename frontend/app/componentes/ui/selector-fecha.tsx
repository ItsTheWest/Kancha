'use client';

import { useMemo } from 'react';
import {
  diasEnMes,
  generarOpcionesAnios,
  generarOpcionesDias,
  OPCIONES_MESES,
} from '../../../lib/datos-personales';
import { SelectorPersonalizado, type OpcionSelector } from './selector-personalizado';

interface SelectorFechaProps {
  name?: string;
  valor: string;
  alCambiar: (iso: string) => void;
  conError?: boolean;
  deshabilitado?: boolean;
  anioMin?: number;
  anioMax?: number;
  ordenAnios?: 'asc' | 'desc';
}

export function SelectorFecha({
  name,
  valor,
  alCambiar,
  conError = false,
  deshabilitado = false,
  anioMin,
  anioMax,
  ordenAnios = 'desc',
}: SelectorFechaProps) {
  const [anio = '', mes = '', dia = ''] = valor ? valor.slice(0, 10).split('-') : [];

  const opcionesAnios = useMemo<OpcionSelector[]>(
    () => generarOpcionesAnios(anioMin, anioMax, ordenAnios),
    [anioMin, anioMax, ordenAnios],
  );
  const maxDias = diasEnMes(mes, anio);
  const opcionesDias = useMemo<OpcionSelector[]>(() => generarOpcionesDias(maxDias), [maxDias]);

  function emitir(nuevoDia: string, nuevoMes: string, nuevoAnio: string) {
    if (nuevoAnio && nuevoMes && nuevoDia) {
      alCambiar(`${nuevoAnio}-${nuevoMes}-${nuevoDia}`);
    } else if (!nuevoAnio && !nuevoMes && !nuevoDia) {
      alCambiar('');
    } else {
      alCambiar(`${nuevoAnio || ''}-${nuevoMes || ''}-${nuevoDia || ''}`);
    }
  }

  function alCambiarDia(nuevoDia: string) {
    emitir(nuevoDia, mes, anio);
  }

  function alCambiarMes(nuevoMes: string) {
    const limite = diasEnMes(nuevoMes, anio);
    const diaAjustado = dia && Number(dia) > limite ? String(limite).padStart(2, '0') : dia;
    emitir(diaAjustado, nuevoMes, anio);
  }

  function alCambiarAnio(nuevoAnio: string) {
    const limite = diasEnMes(mes, nuevoAnio);
    const diaAjustado = dia && Number(dia) > limite ? String(limite).padStart(2, '0') : dia;
    emitir(diaAjustado, mes, nuevoAnio);
  }

  const isoValido = /^\d{4}-\d{2}-\d{2}$/.test(valor) ? valor : '';

  return (
    <div className="grupo-fecha-3">
      {name && <input type="hidden" name={name} value={isoValido} />}
      <SelectorPersonalizado
        ariaLabel="Día"
        placeholder="Día"
        opciones={opcionesDias}
        valor={dia}
        alCambiar={alCambiarDia}
        conError={conError}
        deshabilitado={deshabilitado}
        compacto
      />
      <SelectorPersonalizado
        ariaLabel="Mes"
        placeholder="Mes"
        opciones={OPCIONES_MESES}
        valor={mes}
        alCambiar={alCambiarMes}
        conError={conError}
        deshabilitado={deshabilitado}
        compacto
      />
      <SelectorPersonalizado
        ariaLabel="Año"
        placeholder="Año"
        opciones={opcionesAnios}
        valor={anio}
        alCambiar={alCambiarAnio}
        conError={conError}
        deshabilitado={deshabilitado}
        compacto
      />
    </div>
  );
}
