'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import './carrusel-acceso.css';
import { DURACION_SLIDE_MS, SLIDES } from '../../../lib/carrusel-acceso';

function usaMovimientoReducido() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function CarruselAcceso() {
  const [activo, setActivo] = useState(0);
  const [pausado, setPausado] = useState(false);
  const [reducido, setReducido] = useState(false);
  const videos = useRef<(HTMLVideoElement | null)[]>([]);

  useEffect(() => {
    setReducido(usaMovimientoReducido());
  }, []);

  // Solo el clip visible se reproduce; los demás se detienen para no gastar CPU ni datos.
  useEffect(() => {
    videos.current.forEach((video, i) => {
      if (!video) return;
      if (i === activo && !reducido && !pausado) {
        video.currentTime = 0;
        void video.play().catch(() => undefined);
      } else {
        video.pause();
      }
    });
  }, [activo, reducido, pausado]);

  // Avance automático.
  useEffect(() => {
    if (pausado || reducido) return;
    const temporizador = window.setTimeout(
      () => setActivo((actual) => (actual + 1) % SLIDES.length),
      DURACION_SLIDE_MS,
    );
    return () => window.clearTimeout(temporizador);
  }, [activo, pausado, reducido]);

  const ir = useCallback((indice: number) => setActivo(indice), []);
  const slide = SLIDES[activo];

  return (
    <section
      className="carrusel"
      aria-roledescription="carrusel"
      aria-label="Deportes en Kancha"
      onMouseEnter={() => setPausado(true)}
      onMouseLeave={() => setPausado(false)}
      onFocusCapture={() => setPausado(true)}
      onBlurCapture={() => setPausado(false)}
    >
      {SLIDES.map((s, i) => (
        <div
          key={s.id}
          className="carrusel__slide"
          data-activo={i === activo}
          role="group"
          aria-roledescription="diapositiva"
          aria-label={`${i + 1} de ${SLIDES.length}: ${s.deporte}`}
          aria-hidden={i !== activo}
        >
          {/* El poster es un fotograma del propio clip; sin movimiento se queda fijo. */}
          <video
            ref={(el) => {
              videos.current[i] = el;
            }}
            className="carrusel__medio"
            src={s.video}
            poster={s.poster}
            muted
            loop
            playsInline
            preload={i === 0 ? 'auto' : 'metadata'}
            aria-label={s.descripcion}
          />
        </div>
      ))}

      <div className="carrusel__velo" aria-hidden="true" />

      <div className="carrusel__texto" aria-live="polite">
        <span className="carrusel__deporte">{slide.deporte}</span>
        <p className="carrusel__titular">{slide.titular}</p>
      </div>

      <div className="carrusel__pie">
        {SLIDES.length > 1 ? (
          <div className="carrusel__puntos" role="tablist" aria-label="Elegir diapositiva">
            {SLIDES.map((s, i) => (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={i === activo}
                aria-label={s.deporte}
                className="carrusel__punto"
                data-activo={i === activo}
                onClick={() => ir(i)}
              >
                {i === activo && !pausado && !reducido && (
                  <span
                    key={activo}
                    className="carrusel__progreso"
                    style={{ animationDuration: `${DURACION_SLIDE_MS}ms` }}
                  />
                )}
              </button>
            ))}
          </div>
        ) : (
          <span />
        )}
        <a className="carrusel__credito" href={slide.origen} target="_blank" rel="noopener noreferrer">
          Video: {slide.autor} · {slide.licencia}
        </a>
      </div>
    </section>
  );
}
