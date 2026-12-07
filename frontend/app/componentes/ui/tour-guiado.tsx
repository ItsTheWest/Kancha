'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BotonDeportivo } from './boton-deportivo';

export interface PasoTour {
  id: string;
  etiqueta: string;
  titulo: string;
  descripcion: string;
  obtenerElemento: () => HTMLElement | null;
  alEntrar?: () => void;
  preferenciaPosicion?: 'derecha' | 'izquierda' | 'abajo' | 'arriba';
}

interface TourGuiadoProps {
  abierto: boolean;
  pasos: PasoTour[];
  alCerrar: () => void;
}

interface RectFoco {
  top: number;
  left: number;
  width: number;
  height: number;
}

const PAD_FOCO = 6;
const MARGEN_PANTALLA = 14;
const GAP_TARJETA = 14;

export function TourGuiado({ abierto, pasos, alCerrar }: TourGuiadoProps) {
  const [montado, setMontado] = useState(false);
  const [pasoIndice, setPasoIndice] = useState(0);
  const [rect, setRect] = useState<RectFoco | null>(null);
  const [posTarjeta, setPosTarjeta] = useState<{ top: number; left: number }>({
    top: 24,
    left: 24,
  });
  const tarjetaRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMontado(true);
  }, []);

  useEffect(() => {
    if (abierto) {
      setPasoIndice(0);
    }
  }, [abierto]);

  const pasoActual = pasos[pasoIndice] ?? null;

  useEffect(() => {
    if (!abierto || !pasoActual) return;
    pasoActual.alEntrar?.();
    const el = pasoActual.obtenerElemento();
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
    }
  }, [abierto, pasoIndice, pasoActual]);

  const recalcular = useCallback(() => {
    if (!abierto || !pasoActual) return;
    const el = pasoActual.obtenerElemento();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    if (!el) {
      setRect(null);
      setPosTarjeta({
        top: Math.max(MARGEN_PANTALLA, vh / 2 - 120),
        left: Math.max(MARGEN_PANTALLA, vw / 2 - 175),
      });
      return;
    }

    const r = el.getBoundingClientRect();
    const top = Math.max(0, r.top - PAD_FOCO);
    const left = Math.max(0, r.left - PAD_FOCO);
    const right = Math.min(vw, r.right + PAD_FOCO);
    const bottom = Math.min(vh, r.bottom + PAD_FOCO);
    const foco: RectFoco = {
      top,
      left,
      width: Math.max(0, right - left),
      height: Math.max(0, bottom - top),
    };
    setRect(foco);

    const cardEl = tarjetaRef.current;
    const cardW = cardEl ? cardEl.offsetWidth : Math.min(360, vw - MARGEN_PANTALLA * 2);
    const cardH = cardEl ? cardEl.offsetHeight : 230;

    const espacioDer = vw - (foco.left + foco.width) - MARGEN_PANTALLA;
    const espacioIzq = foco.left - MARGEN_PANTALLA;
    const espacioAbajo = vh - (foco.top + foco.height) - MARGEN_PANTALLA;
    const espacioArriba = foco.top - MARGEN_PANTALLA;

    const pref = pasoActual.preferenciaPosicion ?? 'derecha';
    const candidatos: Array<'derecha' | 'izquierda' | 'abajo' | 'arriba'> = [
      pref,
      'derecha',
      'izquierda',
      'abajo',
      'arriba',
    ];

    let elegido: 'derecha' | 'izquierda' | 'abajo' | 'arriba' | null = null;
    for (const dir of candidatos) {
      if (dir === 'derecha' && espacioDer >= cardW + GAP_TARJETA) {
        elegido = 'derecha';
        break;
      }
      if (dir === 'izquierda' && espacioIzq >= cardW + GAP_TARJETA) {
        elegido = 'izquierda';
        break;
      }
      if (dir === 'abajo' && espacioAbajo >= cardH + GAP_TARJETA) {
        elegido = 'abajo';
        break;
      }
      if (dir === 'arriba' && espacioArriba >= cardH + GAP_TARJETA) {
        elegido = 'arriba';
        break;
      }
    }

    let cardLeft = MARGEN_PANTALLA;
    let cardTop = MARGEN_PANTALLA;

    if (elegido === 'derecha') {
      cardLeft = foco.left + foco.width + GAP_TARJETA;
      cardTop = foco.top;
    } else if (elegido === 'izquierda') {
      cardLeft = foco.left - cardW - GAP_TARJETA;
      cardTop = foco.top;
    } else if (elegido === 'abajo') {
      cardLeft = foco.left + foco.width / 2 - cardW / 2;
      cardTop = foco.top + foco.height + GAP_TARJETA;
    } else if (elegido === 'arriba') {
      cardLeft = foco.left + foco.width / 2 - cardW / 2;
      cardTop = foco.top - cardH - GAP_TARJETA;
    } else {
      cardLeft = vw / 2 - cardW / 2;
      cardTop = vh - cardH - MARGEN_PANTALLA;
    }

    cardLeft = Math.max(MARGEN_PANTALLA, Math.min(vw - cardW - MARGEN_PANTALLA, cardLeft));
    cardTop = Math.max(MARGEN_PANTALLA, Math.min(vh - cardH - MARGEN_PANTALLA, cardTop));
    setPosTarjeta({ top: cardTop, left: cardLeft });
  }, [abierto, pasoActual]);

  useLayoutEffect(() => {
    if (!abierto) return;
    recalcular();
    const rafId = requestAnimationFrame(recalcular);
    const timer = window.setTimeout(recalcular, 260);
    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(timer);
    };
  }, [abierto, pasoIndice, recalcular]);

  useEffect(() => {
    if (!abierto) return;
    const onResizeOrScroll = () => recalcular();
    window.addEventListener('resize', onResizeOrScroll);
    window.addEventListener('scroll', onResizeOrScroll, true);

    const el = pasoActual?.obtenerElemento() ?? null;
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResizeOrScroll) : null;
    if (ro && el) ro.observe(el);

    return () => {
      window.removeEventListener('resize', onResizeOrScroll);
      window.removeEventListener('scroll', onResizeOrScroll, true);
      ro?.disconnect();
    };
  }, [abierto, pasoActual, recalcular]);

  useEffect(() => {
    if (!abierto) return;
    const alTecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        alCerrar();
      } else if (e.key === 'ArrowRight') {
        if (pasoIndice < pasos.length - 1) setPasoIndice((p) => p + 1);
        else alCerrar();
      } else if (e.key === 'ArrowLeft') {
        if (pasoIndice > 0) setPasoIndice((p) => p - 1);
      }
    };
    window.addEventListener('keydown', alTecla);
    return () => window.removeEventListener('keydown', alTecla);
  }, [abierto, pasoIndice, pasos.length, alCerrar]);

  if (!montado || !abierto || !pasoActual) return null;

  const esUltimo = pasoIndice >= pasos.length - 1;

  return createPortal(
    <div className="kancha-tour-capa" role="dialog" aria-modal="true" aria-label="Guía interactiva">
      {rect ? (
        <>
          <div
            className="kancha-tour-velo"
            style={{ top: 0, left: 0, right: 0, height: `${rect.top}px` }}
          />
          <div
            className="kancha-tour-velo"
            style={{
              top: `${rect.top + rect.height}px`,
              left: 0,
              right: 0,
              bottom: 0,
            }}
          />
          <div
            className="kancha-tour-velo"
            style={{
              top: `${rect.top}px`,
              left: 0,
              width: `${rect.left}px`,
              height: `${rect.height}px`,
            }}
          />
          <div
            className="kancha-tour-velo"
            style={{
              top: `${rect.top}px`,
              left: `${rect.left + rect.width}px`,
              right: 0,
              height: `${rect.height}px`,
            }}
          />
          <div
            className="kancha-tour-marco"
            style={{
              top: `${rect.top}px`,
              left: `${rect.left}px`,
              width: `${rect.width}px`,
              height: `${rect.height}px`,
            }}
            aria-hidden="true"
          />
        </>
      ) : (
        <div className="kancha-tour-velo" style={{ inset: 0 }} />
      )}

      <div
        ref={tarjetaRef}
        key={pasoActual.id}
        className="kancha-tour-tarjeta"
        style={{ top: `${posTarjeta.top}px`, left: `${posTarjeta.left}px` }}
      >
        <div className="kancha-tour-tarjeta__cabecera">
          <div className="min-w-0">
            <span className="kancha-panel__etiqueta">
              PASO {pasoIndice + 1} DE {pasos.length} · {pasoActual.etiqueta}
            </span>
            <h3 className="kancha-titulo-equipo kancha-tour-tarjeta__titulo">
              {pasoActual.titulo}
            </h3>
          </div>
          <button
            type="button"
            className="kancha-modal-cerrar"
            onClick={alCerrar}
            aria-label="Cerrar guía"
          >
            ×
          </button>
        </div>

        <p className="kancha-tour-tarjeta__desc">{pasoActual.descripcion}</p>

        <div className="kancha-tour-progreso" aria-hidden="true">
          {pasos.map((p, idx) => (
            <span
              key={p.id}
              className={`kancha-tour-progreso__punto${idx === pasoIndice ? ' activo' : idx < pasoIndice ? ' completado' : ''}`}
            />
          ))}
        </div>

        <div className="kancha-tour-tarjeta__pie">
          {!esUltimo ? (
            <button type="button" onClick={alCerrar} className="kancha-tour-omitir">
              Omitir guía
            </button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2">
            {pasoIndice > 0 && (
              <button
                type="button"
                onClick={() => setPasoIndice((p) => Math.max(0, p - 1))}
                className="boton boton-secundario boton-chico"
              >
                Atrás
              </button>
            )}

            <BotonDeportivo
              type="button"
              onClick={() => {
                if (esUltimo) alCerrar();
                else setPasoIndice((p) => p + 1);
              }}
              cargando={false}
              texto={esUltimo ? 'Finalizar' : 'Siguiente'}
              className="boton boton-chico"
            />
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
