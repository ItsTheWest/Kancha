'use client';

import { useEffect, useId, useRef, useState } from 'react';

export interface OpcionSelector {
  valor: string;
  etiqueta: string;
  detalle?: string;
}

interface Props {
  name?: string;
  opciones: OpcionSelector[];
  valor?: string;
  valorInicial?: string;
  alCambiar?: (valor: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  conError?: boolean;
  compacto?: boolean;
  deshabilitado?: boolean;
}

export function SelectorPersonalizado({
  name,
  opciones,
  valor,
  valorInicial = '',
  alCambiar,
  placeholder = 'Seleccionar',
  ariaLabel,
  conError = false,
  compacto = false,
  deshabilitado = false,
}: Props) {
  const esControlado = valor !== undefined;
  const [valorInterno, setValorInterno] = useState(valorInicial);
  const valorActual = esControlado ? valor : valorInterno;

  const [abierto, setAbierto] = useState(false);
  const [indiceFoco, setIndiceFoco] = useState(-1);
  const contenedorRef = useRef<HTMLDivElement>(null);
  const listaRef = useRef<HTMLUListElement>(null);
  const idLista = useId();

  const opcionSeleccionada = opciones.find((o) => o.valor === valorActual) ?? null;

  useEffect(() => {
    if (!abierto) return;
    function manejarClickExterior(e: MouseEvent) {
      if (contenedorRef.current && !contenedorRef.current.contains(e.target as Node)) {
        setAbierto(false);
      }
    }
    document.addEventListener('mousedown', manejarClickExterior);
    return () => document.removeEventListener('mousedown', manejarClickExterior);
  }, [abierto]);

  useEffect(() => {
    if (!abierto) return;
    const idx = opciones.findIndex((o) => o.valor === valorActual);
    setIndiceFoco(idx >= 0 ? idx : 0);
  }, [abierto, opciones, valorActual]);

  useEffect(() => {
    if (!abierto || indiceFoco < 0 || !listaRef.current) return;
    const el = listaRef.current.children[indiceFoco] as HTMLElement | undefined;
    el?.scrollIntoView({ block: 'nearest' });
  }, [abierto, indiceFoco]);

  function seleccionar(nuevoValor: string) {
    if (!esControlado) setValorInterno(nuevoValor);
    alCambiar?.(nuevoValor);
    setAbierto(false);
  }

  function manejarTeclado(e: React.KeyboardEvent<HTMLButtonElement>) {
    if (deshabilitado) return;

    if (e.key === 'Escape') {
      setAbierto(false);
      return;
    }

    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!abierto) {
        setAbierto(true);
        return;
      }
      const delta = e.key === 'ArrowDown' ? 1 : -1;
      setIndiceFoco((prev) => {
        const base = prev < 0 ? 0 : prev;
        return (base + delta + opciones.length) % opciones.length;
      });
      return;
    }

    if (e.key === 'Enter' || e.key === ' ') {
      if (abierto && indiceFoco >= 0 && opciones[indiceFoco]) {
        e.preventDefault();
        seleccionar(opciones[indiceFoco].valor);
      }
    }
  }

  return (
    <div
      ref={contenedorRef}
      className={`selector-kancha${abierto ? ' abierto' : ''}${conError ? ' con-error' : ''}${compacto ? ' compacto' : ''}`}
    >
      {name && <input type="hidden" name={name} value={valorActual} />}

      <button
        type="button"
        className="selector-kancha__boton"
        aria-haspopup="listbox"
        aria-expanded={abierto}
        aria-controls={idLista}
        aria-label={ariaLabel}
        disabled={deshabilitado}
        onClick={() => setAbierto((prev) => !prev)}
        onKeyDown={manejarTeclado}
      >
        <span className={`selector-kancha__texto${opcionSeleccionada ? '' : ' placeholder'}`}>
          {opcionSeleccionada ? opcionSeleccionada.etiqueta : placeholder}
        </span>
        <svg
          className="selector-kancha__flecha"
          viewBox="0 0 24 24"
          width="16"
          height="16"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {abierto && (
        <ul
          ref={listaRef}
          id={idLista}
          role="listbox"
          className="selector-kancha__lista"
          aria-label={ariaLabel}
        >
          {opciones.map((op, idx) => {
            const seleccionado = op.valor === valorActual;
            const enfocado = idx === indiceFoco;
            return (
              <li
                key={op.valor}
                role="option"
                aria-selected={seleccionado}
                className={`selector-kancha__opcion${seleccionado ? ' seleccionada' : ''}${enfocado ? ' enfocada' : ''}`}
                onMouseEnter={() => setIndiceFoco(idx)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  seleccionar(op.valor);
                }}
              >
                <span>{op.etiqueta}</span>
                {op.detalle && <span className="selector-kancha__detalle">{op.detalle}</span>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
