'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export interface OpcionSelector {
  valor: string;
  etiqueta: string;
  detalle?: string;
}

interface Props {
  name?: string;
  opciones: readonly OpcionSelector[];
  valor?: string;
  valorInicial?: string;
  alCambiar?: (valor: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  conError?: boolean;
  compacto?: boolean;
  barra?: boolean;
  deshabilitado?: boolean;
  icono?: ReactNode;
}

interface CoordsLista {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
  haciaArriba: boolean;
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
  barra = false,
  deshabilitado = false,
  icono,
}: Props) {
  const esControlado = valor !== undefined;
  const [valorInterno, setValorInterno] = useState(valorInicial);
  const valorActual = esControlado ? valor : valorInterno;

  const [abierto, setAbierto] = useState(false);
  const [indiceFoco, setIndiceFoco] = useState(-1);
  const [coords, setCoords] = useState<CoordsLista | null>(null);
  const [montado, setMontado] = useState(false);

  const contenedorRef = useRef<HTMLDivElement>(null);
  const botonRef = useRef<HTMLButtonElement>(null);
  const listaRef = useRef<HTMLUListElement>(null);
  const idLista = useId();

  const opcionSeleccionada = opciones.find((o) => o.valor === valorActual) ?? null;

  useEffect(() => {
    setMontado(true);
  }, []);

  function calcularPosicion() {
    const btn = botonRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const espacioAbajo = window.innerHeight - rect.bottom - 12;
    const espacioArriba = rect.top - 12;
    const haciaArriba = espacioAbajo < 190 && espacioArriba > espacioAbajo;
    const maxHeight = Math.min(240, Math.max(120, haciaArriba ? espacioArriba : espacioAbajo));
    const width = Math.min(Math.max(rect.width, 96), window.innerWidth - 24);
    const left = Math.max(12, Math.min(rect.left, window.innerWidth - width - 12));

    setCoords({
      top: haciaArriba ? rect.top - 4 : rect.bottom + 4,
      left,
      width,
      maxHeight,
      haciaArriba,
    });
  }

  useLayoutEffect(() => {
    if (!abierto) return;
    calcularPosicion();
    const alReposicionar = () => calcularPosicion();
    window.addEventListener('resize', alReposicionar);
    window.addEventListener('scroll', alReposicionar, true);
    return () => {
      window.removeEventListener('resize', alReposicionar);
      window.removeEventListener('scroll', alReposicionar, true);
    };
  }, [abierto]);

  useEffect(() => {
    if (!abierto) return;
    function manejarClickExterior(e: MouseEvent) {
      const target = e.target as Node;
      if (
        contenedorRef.current &&
        !contenedorRef.current.contains(target) &&
        (!listaRef.current || !listaRef.current.contains(target))
      ) {
        setAbierto(false);
      }
    }
    function manejarEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setAbierto(false);
      }
    }
    document.addEventListener('mousedown', manejarClickExterior);
    document.addEventListener('keydown', manejarEsc);
    return () => {
      document.removeEventListener('mousedown', manejarClickExterior);
      document.removeEventListener('keydown', manejarEsc);
    };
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
      className={`selector-kancha${abierto ? ' abierto' : ''}${conError ? ' con-error' : ''}${compacto ? ' compacto' : ''}${barra ? ' barra-filtro' : ''}`}
    >
      {name && <input type="hidden" name={name} value={valorActual} />}

      <button
        ref={botonRef}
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
        <span className="inline-flex min-w-0 flex-1 items-center gap-1.5">
          {icono && <span className="shrink-0 opacity-75">{icono}</span>}
          <span className={`selector-kancha__texto${opcionSeleccionada ? '' : ' placeholder'}`}>
            {opcionSeleccionada ? opcionSeleccionada.etiqueta : placeholder}
          </span>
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

      {abierto &&
        montado &&
        coords &&
        createPortal(
          <ul
            ref={listaRef}
            id={idLista}
            role="listbox"
            className={`selector-kancha__lista selector-kancha__lista--portal${coords.haciaArriba ? ' arriba' : ''}`}
            aria-label={ariaLabel}
            style={{
              position: 'fixed',
              top: coords.top,
              left: coords.left,
              right: 'auto',
              bottom: 'auto',
              width: coords.width,
              minWidth: 0,
              maxHeight: coords.maxHeight,
              transform: coords.haciaArriba ? 'translateY(-100%)' : undefined,
              zIndex: 420,
            }}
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
          </ul>,
          document.body,
        )}
    </div>
  );
}
