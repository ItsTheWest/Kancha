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

type DeportePelota = 'futbol' | 'baloncesto' | 'beisbol' | 'tenis';

const ORDEN_PELOTAS: DeportePelota[] = ['futbol', 'baloncesto', 'beisbol', 'tenis'];

function PelotaDeporte({ tipo }: { tipo: DeportePelota }) {
  if (tipo === 'futbol') {
    return (
      <svg key="futbol" className="boton-deportivo__pelota" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9.5" />
        <polygon points="12 7.5 15.8 10.3 14.3 14.8 9.7 14.8 8.2 10.3" fill="currentColor" fillOpacity="0.3" />
        <line x1="12" y1="2.5" x2="12" y2="7.5" />
        <line x1="21" y1="9" x2="15.8" y2="10.3" />
        <line x1="17.8" y1="19.6" x2="14.3" y2="14.8" />
        <line x1="6.2" y1="19.6" x2="9.7" y2="14.8" />
        <line x1="3" y1="9" x2="8.2" y2="10.3" />
      </svg>
    );
  }

  if (tipo === 'baloncesto') {
    return (
      <svg key="baloncesto" className="boton-deportivo__pelota" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9.5" />
        <line x1="12" y1="2.5" x2="12" y2="21.5" />
        <line x1="2.5" y1="12" x2="21.5" y2="12" />
        <path d="M5.2 5.4a9.2 9.2 0 0 1 0 13.2" />
        <path d="M18.8 5.4a9.2 9.2 0 0 0 0 13.2" />
      </svg>
    );
  }

  if (tipo === 'beisbol') {
    return (
      <svg key="beisbol" className="boton-deportivo__pelota" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9.5" />
        <path d="M6.4 4.5a11 11 0 0 1 0 15" />
        <path d="M17.6 4.5a11 11 0 0 0 0 15" />
      </svg>
    );
  }

  return (
    <svg key="tenis" className="boton-deportivo__pelota" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9.5" />
      <path d="M5.2 5.4c3.4 2.2 3.4 11 0 13.2" />
      <path d="M18.8 5.4c-3.4 2.2-3.4 11 0 13.2" />
    </svg>
  );
}

export function BotonDeportivo({
  texto,
  textoCargando = 'Cargando…',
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
      setIndice((prev) => (prev + 1) % ORDEN_PELOTAS.length);
    }, 380);
    return () => window.clearInterval(id);
  }, [cargando]);

  return (
    <button
      type={type}
      className={`${className} boton-deportivo${cargando ? ' boton-deportivo--cargando' : ''}`}
      disabled={cargando || disabled}
      aria-label={cargando ? textoCargando : undefined}
      onClick={onClick}
    >
      {cargando ? (
        <span className="boton-deportivo__contenido">
          <PelotaDeporte tipo={ORDEN_PELOTAS[indice]} />
        </span>
      ) : (
        <span>{texto}</span>
      )}
    </button>
  );
}
