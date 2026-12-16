'use client';

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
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
  buscable?: boolean;
  placeholderBusqueda?: string;
}

interface CoordsLista {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
  haciaArriba: boolean;
}

function normalizarTexto(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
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
  buscable = false,
  placeholderBusqueda = 'Buscar…',
}: Props) {
  const esControlado = valor !== undefined;
  const [valorInterno, setValorInterno] = useState(valorInicial);
  const valorActual = esControlado ? valor : valorInterno;

  const [abierto, setAbierto] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [indiceFoco, setIndiceFoco] = useState(-1);
  const [coords, setCoords] = useState<CoordsLista | null>(null);
  const [montado, setMontado] = useState(false);

  const contenedorRef = useRef<HTMLDivElement>(null);
  const botonRef = useRef<HTMLButtonElement>(null);
  const portalRef = useRef<HTMLDivElement>(null);
  const listaRef = useRef<HTMLUListElement>(null);
  const buscadorRef = useRef<HTMLInputElement>(null);
  const idLista = useId();

  const opcionSeleccionada = opciones.find((o) => o.valor === valorActual) ?? null;

  const opcionesFiltradas = useMemo(() => {
    if (!buscable) return opciones;
    const q = normalizarTexto(busqueda.trim());
    if (!q) return opciones;
    return opciones.filter((op) =>
      normalizarTexto(`${op.etiqueta} ${op.detalle ?? ''}`).includes(q),
    );
  }, [buscable, busqueda, opciones]);

  useEffect(() => {
    setMontado(true);
  }, []);

  function calcularPosicion() {
    const btn = botonRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const espacioAbajo = window.innerHeight - rect.bottom - 12;
    const espacioArriba = rect.top - 12;
    const tope = buscable ? 340 : 240;
    const minimo = buscable ? 160 : 120;
    const haciaArriba = espacioAbajo < (buscable ? 220 : 190) && espacioArriba > espacioAbajo;
    const maxHeight = Math.min(tope, Math.max(minimo, haciaArriba ? espacioArriba : espacioAbajo));
    const width = Math.min(Math.max(rect.width, buscable ? 240 : 96), window.innerWidth - 24);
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto, buscable]);

  useEffect(() => {
    if (!abierto) {
      setBusqueda('');
      return;
    }
    if (buscable) {
      const id = requestAnimationFrame(() => buscadorRef.current?.focus());
      return () => cancelAnimationFrame(id);
    }
  }, [abierto, buscable]);

  useEffect(() => {
    if (!abierto) return;
    function manejarClickExterior(e: MouseEvent) {
      const target = e.target as Node;
      const dentroPortal = portalRef.current?.contains(target) || listaRef.current?.contains(target);
      if (contenedorRef.current && !contenedorRef.current.contains(target) && !dentroPortal) {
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
    const idx = opcionesFiltradas.findIndex((o) => o.valor === valorActual);
    setIndiceFoco(idx >= 0 ? idx : 0);
  }, [abierto, opcionesFiltradas, valorActual]);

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

  function moverFoco(delta: number) {
    if (opcionesFiltradas.length === 0) return;
    setIndiceFoco((prev) => {
      const base = prev < 0 ? 0 : prev;
      return (base + delta + opcionesFiltradas.length) % opcionesFiltradas.length;
    });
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
      moverFoco(e.key === 'ArrowDown' ? 1 : -1);
      return;
    }

    if (e.key === 'Enter' || e.key === ' ') {
      if (abierto && indiceFoco >= 0 && opcionesFiltradas[indiceFoco]) {
        e.preventDefault();
        seleccionar(opcionesFiltradas[indiceFoco].valor);
      }
    }
  }

  function manejarTecladoBuscador(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Escape') {
      e.stopPropagation();
      setAbierto(false);
      botonRef.current?.focus();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      moverFoco(1);
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      moverFoco(-1);
      return;
    }
    if (e.key === 'Enter') {
      if (indiceFoco >= 0 && opcionesFiltradas[indiceFoco]) {
        e.preventDefault();
        seleccionar(opcionesFiltradas[indiceFoco].valor);
      }
    }
  }

  function renderOpciones() {
    if (opcionesFiltradas.length === 0) {
      return <li className="selector-kancha__vacio">Sin coincidencias.</li>;
    }
    return opcionesFiltradas.map((op, idx) => {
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
    });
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
          buscable ? (
            <div
              ref={portalRef}
              className={`selector-kancha__lista selector-kancha__lista--portal selector-kancha__lista--con-busqueda${coords.haciaArriba ? ' arriba' : ''}`}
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
              <div className="selector-kancha__busqueda">
                <svg
                  className="selector-kancha__busqueda-icono"
                  viewBox="0 0 24 24"
                  width="15"
                  height="15"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="11" cy="11" r="8" />
                  <path d="m21 21-4.3-4.3" />
                </svg>
                <input
                  ref={buscadorRef}
                  type="search"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  onKeyDown={manejarTecladoBuscador}
                  placeholder={placeholderBusqueda}
                  aria-label={placeholderBusqueda}
                  className="selector-kancha__buscador"
                />
              </div>
              <ul
                ref={listaRef}
                id={idLista}
                role="listbox"
                aria-label={ariaLabel}
                className="selector-kancha__opciones-scroll"
              >
                {renderOpciones()}
              </ul>
            </div>
          ) : (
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
              {renderOpciones()}
            </ul>
          ),
          document.body,
        )}
    </div>
  );
}
