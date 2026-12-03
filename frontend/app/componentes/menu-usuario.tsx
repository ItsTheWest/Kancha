'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import type { Perfil } from '../../lib/api';
import { cerrarSesion } from '../acciones/auth';
import {
  IconoAlerta,
  IconoCheck,
  IconoClub,
  IconoPerfil,
  IconoSalir,
} from './iconos-deporte';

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
          width: '38px',
          height: '38px',
          borderRadius: '50%',
          padding: 0,
          border: '2px solid var(--header-borde, var(--borde))',
          backgroundColor: 'var(--color-club-primario, #e10600)',
          color: 'var(--color-texto-boton-primario, #ffffff)',
          display: 'grid',
          placeItems: 'center',
          fontWeight: 800,
          fontSize: '0.88rem',
          overflow: 'hidden',
          cursor: 'pointer',
          transition: 'border-color 0.2s ease, transform 0.2s ease',
        }}
        title={`${perfil.nombres} ${perfil.apellidos}`}
        aria-label={`Menú de ${perfil.nombres} ${perfil.apellidos}`}
        aria-expanded={abierto}
        aria-haspopup="true"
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
      </button>

      {abierto && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 0.5rem)',
            right: 0,
            width: '250px',
            backgroundColor: 'var(--superficie)',
            border: '1px solid var(--borde)',
            borderRadius: '0.65rem',
            boxShadow: '0 14px 32px rgba(0, 0, 0, 0.35)',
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
              display: 'flex',
              flexDirection: 'column',
              gap: '0.2rem',
            }}
          >
            <div style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--texto)' }}>
              {perfil.nombres} {perfil.apellidos}
            </div>
            <div className="suave" style={{ fontSize: '0.75rem', wordBreak: 'break-all' }}>
              {perfil.correo}
            </div>
            <span
              style={{
                marginTop: '0.25rem',
                fontSize: '0.7rem',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem',
                color: verificado ? '#10b981' : '#f59e0b',
              }}
            >
              {verificado ? <IconoCheck width={12} height={12} /> : <IconoAlerta width={12} height={12} />}
              <span>{verificado ? 'Cuenta verificada' : 'Sin verificar'}</span>
            </span>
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
              }}
            >
              <IconoPerfil width={16} height={16} />
              <span>Mi Perfil y Carnet QR</span>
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
              }}
            >
              <IconoClub width={16} height={16} />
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
                  gap: '0.55rem',
                  border: 'none',
                  background: 'none',
                  color: 'var(--error)',
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                  borderRadius: '0.375rem',
                  textAlign: 'left',
                }}
              >
                <IconoSalir width={16} height={16} />
                <span>Cerrar sesión</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
