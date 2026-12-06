'use client';

import { useEffect, useState } from 'react';

interface AnimacionTemaProps {
  activo: boolean;
  nombreClub: string;
  logoUrl?: string;
  colorPrimario: string;
  colorAcento: string;
  alTerminar?: () => void;
}

export function AnimacionTema({
  activo,
  nombreClub,
  logoUrl,
  colorPrimario,
  colorAcento,
  alTerminar,
}: AnimacionTemaProps) {
  const [fase, setFase] = useState(0);

  useEffect(() => {
    if (!activo) {
      setFase(0);
      return;
    }

    const t1 = setTimeout(() => setFase(1), 400);
    const t2 = setTimeout(() => setFase(2), 900);
    const t3 = setTimeout(() => {
      setFase(3);
      if (alTerminar) alTerminar();
    }, 1350);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [activo, alTerminar]);

  if (!activo) return null;

  const mensajes = [
    'Aplicando identidad visual...',
    'Calibrando fondo, header y contrastes del menú...',
    '¡Identidad del club lista!',
    'Listo',
  ];

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(7, 10, 14, 0.88)',
        backdropFilter: 'blur(10px)',
        WebkitBackdropFilter: 'blur(10px)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999,
        padding: '1.5rem',
        animation: 'fadeInTema 0.25s ease-out',
      }}
      role="status"
      aria-live="polite"
    >
      <div
        style={{
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: '1.5rem',
        }}
      >
        {/* Onda expansiva de color */}
        <div
          style={{
            position: 'absolute',
            width: '120px',
            height: '120px',
            borderRadius: '50%',
            background: `radial-gradient(circle, ${colorPrimario}44 0%, transparent 70%)`,
            animation: 'ondaColor 1.8s infinite ease-out',
          }}
        />

        {/* Logo o iniciales del Club con resplandor */}
        <div
          style={{
            position: 'relative',
            width: '80px',
            height: '80px',
            borderRadius: '1rem',
            background: '#141a22',
            border: `2px solid ${colorAcento}`,
            boxShadow: `0 0 28px ${colorPrimario}66`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
            animation: 'pulsoEscudo 1.4s infinite ease-in-out',
          }}
        >
          {logoUrl ? (
            <img
              src={logoUrl}
              alt={nombreClub}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'contain',
                padding: '0.35rem',
              }}
            />
          ) : (
            <span
              style={{
                fontSize: '1.75rem',
                fontWeight: 800,
                color: colorPrimario,
                letterSpacing: '-0.03em',
              }}
            >
              {nombreClub ? nombreClub.slice(0, 2).toUpperCase() : 'KC'}
            </span>
          )}
        </div>
      </div>

      {/* Nombre del Club */}
      <div
        style={{
          fontSize: '1.15rem',
          fontWeight: 700,
          color: '#ffffff',
          marginBottom: '0.4rem',
          textAlign: 'center',
        }}
      >
        {nombreClub || 'Kancha Club'}
      </div>

      {/* Mensaje de progreso con micro-transición */}
      <div
        style={{
          fontSize: '0.85rem',
          color: 'var(--texto-suave)',
          marginBottom: '1.25rem',
          textAlign: 'center',
          minHeight: '1.4rem',
        }}
      >
        {mensajes[fase]}
      </div>

      {/* Barra de progreso animada */}
      <div
        style={{
          width: '160px',
          height: '4px',
          borderRadius: '999px',
          background: 'rgba(255, 255, 255, 0.1)',
          overflow: 'hidden',
          position: 'relative',
        }}
      >
        <div
          style={{
            height: '100%',
            width: fase === 0 ? '30%' : fase === 1 ? '70%' : '100%',
            background: `linear-gradient(90deg, ${colorPrimario}, ${colorAcento})`,
            borderRadius: '999px',
            transition: 'width 0.4s cubic-bezier(0.4, 0, 0.2, 1)',
            boxShadow: `0 0 10px ${colorAcento}`,
          }}
        />
      </div>
    </div>
  );
}
