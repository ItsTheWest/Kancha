'use client';

import { useEffect, useState } from 'react';

interface BotonDeportivoProps {
  texto: string;
  textoCargando?: string;
  cargando: boolean;
  type?: 'submit' | 'button';
  className?: string;
  onClick?: () => void;
  disabled?: boolean;
}

type CuadroDeporte =
  | 'cancha_baloncesto'
  | 'balon_baloncesto'
  | 'cancha_futbol'
  | 'balon_futbol'
  | 'cancha_beisbol'
  | 'pelota_beisbol'
  | 'cancha_tenis'
  | 'pelota_tenis';

const SECUENCIA_DEPORTE: CuadroDeporte[] = [
  'cancha_baloncesto',
  'balon_baloncesto',
  'cancha_futbol',
  'balon_futbol',
  'cancha_beisbol',
  'pelota_beisbol',
  'cancha_tenis',
  'pelota_tenis',
];

function IconoDeporteCiclo({ tipo }: { tipo: CuadroDeporte }) {
  switch (tipo) {
    // Inspirado directamente en la referencia de cancha redondeada [ ) | ( ]
    case 'cancha_baloncesto':
      return (
        <svg key={tipo} className="boton-deportivo__pelota" viewBox="0 0 28 22" width="24" height="19" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="2" y="2" width="24" height="18" rx="4" fill="currentColor" fillOpacity="0.14" />
          <line x1="14" y1="4.5" x2="14" y2="17.5" />
          <path d="M5 7a4 4 0 0 1 0 8" />
          <path d="M23 7a4 4 0 0 0 0 8" />
        </svg>
      );

    case 'balon_baloncesto':
      return (
        <svg key={tipo} className="boton-deportivo__pelota" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity="0.14" />
          <line x1="12" y1="3" x2="12" y2="21" />
          <line x1="3" y1="12" x2="21" y2="12" />
          <path d="M5.4 5.6a8.5 8.5 0 0 1 0 12.8" />
          <path d="M18.6 5.6a8.5 8.5 0 0 0 0 12.8" />
        </svg>
      );

    case 'cancha_futbol':
      return (
        <svg key={tipo} className="boton-deportivo__pelota" viewBox="0 0 28 22" width="24" height="19" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="2" y="2" width="24" height="18" rx="4" fill="currentColor" fillOpacity="0.14" />
          <line x1="14" y1="2.5" x2="14" y2="19.5" />
          <circle cx="14" cy="11" r="3.2" />
          <path d="M2.5 7.5h3.5v7H2.5" />
          <path d="M25.5 7.5H22v7h3.5" />
        </svg>
      );

    case 'balon_futbol':
      return (
        <svg key={tipo} className="boton-deportivo__pelota" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity="0.14" />
          <polygon points="12 7.8 15.6 10.4 14.2 14.7 9.8 14.7 8.4 10.4" fill="currentColor" fillOpacity="0.4" />
          <line x1="12" y1="3" x2="12" y2="7.8" />
          <line x1="20.5" y1="9.2" x2="15.6" y2="10.4" />
          <line x1="17.5" y1="19.2" x2="14.2" y2="14.7" />
          <line x1="6.5" y1="19.2" x2="9.8" y2="14.7" />
          <line x1="3.5" y1="9.2" x2="8.4" y2="10.4" />
        </svg>
      );

    case 'cancha_beisbol':
      return (
        <svg key={tipo} className="boton-deportivo__pelota" viewBox="0 0 28 22" width="24" height="19" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="2" y="2" width="24" height="18" rx="4" fill="currentColor" fillOpacity="0.14" />
          <path d="M14 17L7.5 10.5a9 9 0 0 1 13 0L14 17Z" />
          <circle cx="14" cy="12.2" r="1.1" fill="currentColor" />
        </svg>
      );

    case 'pelota_beisbol':
      return (
        <svg key={tipo} className="boton-deportivo__pelota" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity="0.14" />
          <path d="M6.8 5a10 10 0 0 1 0 14" />
          <path d="M17.2 5a10 10 0 0 0 0 14" />
        </svg>
      );

    case 'cancha_tenis':
      return (
        <svg key={tipo} className="boton-deportivo__pelota" viewBox="0 0 28 22" width="24" height="19" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="2" y="2" width="24" height="18" rx="4" fill="currentColor" fillOpacity="0.14" />
          <line x1="14" y1="2.5" x2="14" y2="19.5" strokeDasharray="2 2" />
          <line x1="7" y1="5.5" x2="21" y2="5.5" />
          <line x1="7" y1="16.5" x2="21" y2="16.5" />
          <line x1="7" y1="11" x2="21" y2="11" />
        </svg>
      );

    case 'pelota_tenis':
      return (
        <svg key={tipo} className="boton-deportivo__pelota" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity="0.14" />
          <path d="M5.4 5.6c3.2 2.2 3.2 10.6 0 12.8" />
          <path d="M18.6 5.6c-3.2 2.2-3.2 10.6 0 12.8" />
        </svg>
      );
  }
}

export function BotonDeportivo({
  texto,
  textoCargando = 'Cargando',
  cargando,
  type = 'submit',
  className = 'boton',
  onClick,
  disabled = false,
}: BotonDeportivoProps) {
  const [indice, setIndice] = useState(0);

  useEffect(() => {
    if (!cargando) {
      setIndice(0);
      return;
    }
    const id = window.setInterval(() => {
      setIndice((prev) => (prev + 1) % SECUENCIA_DEPORTE.length);
    }, 1150);
    return () => window.clearInterval(id);
  }, [cargando]);

  return (
    <button
      type={type}
      className={`${className} boton-deportivo${cargando ? ' boton-deportivo--cargando' : ''}`}
      disabled={cargando || disabled}
      onClick={onClick}
    >
      <span className="boton-deportivo__franja" aria-hidden="true" />
      {cargando ? (
        <span className="boton-deportivo__contenido">
          <span>{textoCargando}</span>
          <span className="boton-deportivo__icono-slot">
            <IconoDeporteCiclo tipo={SECUENCIA_DEPORTE[indice]} />
          </span>
        </span>
      ) : (
        <span className="boton-deportivo__contenido">
          <span>{texto}</span>
          <svg
            className="boton-deportivo__flecha"
            viewBox="0 0 20 20"
            width="16"
            height="16"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M5 4l6 6-6 6" />
            <path d="M11 4l6 6-6 6" opacity="0.55" />
          </svg>
        </span>
      )}
    </button>
  );
}
