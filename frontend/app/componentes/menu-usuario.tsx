'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import type { Perfil } from '../../lib/api';
import { cerrarSesion } from '../acciones/auth';

interface Props {
  perfil: Perfil;
}

export function MenuUsuario({ perfil }: Props) {
  const [abierto, setAbierto] = useState(false);
  const contenedorRef = useRef<HTMLDivElement>(null);

  const verificado = perfil.estadoVerificacion === 'verificado';

  useEffect(() => {
    function manejarClickExterior(e: MouseEvent) {
      if (contenedorRef.current && !contenedorRef.current.contains(e.target as Node)) {
        setAbierto(false);
      }
    }
    document.addEventListener('mousedown', manejarClickExterior);
    return () => document.removeEventListener('mousedown', manejarClickExterior);
  }, []);

  return (
    <div ref={contenedorRef} style={{ position: 'relative' }}>
      <button
        type="button"
        onClick={() => setAbierto((prev) => !prev)}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          background: 'none',
          border: '1px solid var(--header-borde, var(--borde))',
          borderRadius: '2rem',
          padding: '0.35rem 0.75rem',
          color: 'var(--header-texto, var(--texto))',
          cursor: 'pointer',
          transition: 'all 0.2s ease',
        }}
        aria-expanded={abierto}
        aria-haspopup="true"
      >
        {/* Avatar o Inicial */}
        <div
          style={{
            width: '28px',
            height: '28px',
            borderRadius: '50%',
            backgroundColor: 'var(--primario, #3ecf8e)',
            color: 'var(--primario-texto, #000)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontWeight: 700,
            fontSize: '0.75rem',
            overflow: 'hidden',
          }}
        >
          {perfil.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={perfil.avatarUrl}
              alt={perfil.nombres}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          ) : (
            perfil.nombres?.[0]?.toUpperCase() || 'U'
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', textAlign: 'left' }}>
          <span style={{ fontSize: '0.8rem', fontWeight: 600, lineHeight: 1.2 }}>
            {perfil.nombres} {perfil.apellidos}
          </span>
          <span
            style={{
              fontSize: '0.65rem',
              fontWeight: 500,
              display: 'flex',
              alignItems: 'center',
              gap: '0.2rem',
              color: verificado ? '#10b981' : '#f59e0b',
            }}
          >
            {verificado ? '✓ Verificado' : '⚠️ No verificado'}
          </span>
        </div>

        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{
            transform: abierto ? 'rotate(180deg)' : 'none',
            transition: 'transform 0.2s ease',
          }}
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {/* Menú desplegable */}
      {abierto && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 0.5rem)',
            right: 0,
            width: '240px',
            backgroundColor: 'var(--superficie, #111827)',
            border: '1px solid var(--borde, #374151)',
            borderRadius: '0.75rem',
            boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.4)',
            zIndex: 100,
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <div
            style={{
              padding: '0.85rem',
              borderBottom: '1px solid var(--borde)',
              backgroundColor: 'var(--fondo)',
            }}
          >
            <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--texto)' }}>
              {perfil.nombres} {perfil.apellidos}
            </div>
            <div className="suave" style={{ fontSize: '0.75rem', wordBreak: 'break-all' }}>
              {perfil.correo}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', padding: '0.35rem 0' }}>
            <Link
              href="/perfil"
              onClick={() => setAbierto(false)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.65rem',
                padding: '0.6rem 1rem',
                color: 'var(--texto)',
                textDecoration: 'none',
                fontSize: '0.85rem',
                transition: 'background-color 0.15s ease',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--borde)')}
              onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
            >
              <span>🪪</span>
              <span>Mi Perfil y Carnet QR</span>
            </Link>

            <Link
              href="/perfil/verificacion"
              onClick={() => setAbierto(false)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.65rem',
                padding: '0.6rem 1rem',
                color: verificado ? 'var(--texto)' : '#f59e0b',
                textDecoration: 'none',
                fontSize: '0.85rem',
                fontWeight: verificado ? 400 : 600,
                transition: 'background-color 0.15s ease',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--borde)')}
              onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
            >
              <span>🛡️</span>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <span>Verificar Identidad</span>
                {!verificado && (
                  <span style={{ fontSize: '0.7rem', color: '#f59e0b' }}>
                    Requerido para competir
                  </span>
                )}
              </div>
            </Link>

            <Link
              href="/clubes"
              onClick={() => setAbierto(false)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.65rem',
                padding: '0.6rem 1rem',
                color: 'var(--texto)',
                textDecoration: 'none',
                fontSize: '0.85rem',
                transition: 'background-color 0.15s ease',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--borde)')}
              onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
            >
              <span>⚽</span>
              <span>Mis Clubes</span>
            </Link>
          </div>

          <div
            style={{
              borderTop: '1px solid var(--borde)',
              padding: '0.35rem 0.5rem',
            }}
          >
            <form action={cerrarSesion}>
              <button
                type="submit"
                style={{
                  width: '100%',
                  padding: '0.5rem 0.75rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  border: 'none',
                  background: 'none',
                  color: '#ef4444',
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                  borderRadius: '0.375rem',
                  textAlign: 'left',
                }}
              >
                <span>🚪</span>
                <span>Cerrar sesión</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
