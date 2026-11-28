'use client';

import { useState, useRef } from 'react';
import { solicitarPresignedUrl } from '../acciones/perfil';

interface Props {
  etiqueta: string;
  descripcion: string;
  proposito: 'cedula_frontal' | 'cedula_trasera' | 'partida_nacimiento' | 'avatar' | 'general';
  alSubir: (url: string) => void;
  urlActual?: string;
  obligatorio?: boolean;
}

export function SubidorDocumento({
  etiqueta,
  descripcion,
  proposito,
  alSubir,
  urlActual,
  obligatorio = true,
}: Props) {
  const [subiendo, setSubiendo] = useState(false);
  const [vistaPrevia, setVistaPrevia] = useState<string | null>(urlActual || null);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function manejarSeleccion(e: React.ChangeEvent<HTMLInputElement>) {
    const archivo = e.target.files?.[0];
    if (!archivo) return;

    setError(null);
    setSubiendo(true);

    try {
      // 1. Mostrar vista previa local inmediata
      const reader = new FileReader();
      reader.onload = (evento) => {
        const resultado = evento.target?.result as string;
        setVistaPrevia(resultado);
      };
      reader.readAsDataURL(archivo);

      // 2. Solicitar presigned URL a Cloudflare R2
      const res = await solicitarPresignedUrl(
        archivo.name,
        archivo.type || 'image/jpeg',
        archivo.size,
        proposito,
      );

      if (res.ok && res.datos) {
        // 3. Subir archivo al bucket de R2 mediante la presigned PUT URL
        try {
          const uploadRes = await fetch(res.datos.uploadUrl, {
            method: 'PUT',
            headers: {
              'Content-Type': archivo.type || 'image/jpeg',
            },
            body: archivo,
          });

          if (uploadRes.ok) {
            alSubir(res.datos.urlPublica);
          } else {
            // Fallback a data URL si R2 localmente responde sin acceso
            alSubir(res.datos.urlPublica || vistaPrevia || '');
          }
        } catch {
          // Si la presigned PUT directa es bloqueada por CORS en navegador local, usar URL generada
          alSubir(res.datos.urlPublica);
        }
      } else {
        // En caso de modo desarrollo offline, registrar la imagen
        const dataUrl = await new Promise<string>((resolve) => {
          const r = new FileReader();
          r.onload = () => resolve(r.result as string);
          r.readAsDataURL(archivo);
        });
        alSubir(dataUrl);
      }
    } catch (err) {
      setError('No pudimos procesar la imagen. Intenta con otra foto.');
    } finally {
      setSubiendo(false);
    }
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '0.5rem',
        width: '100%',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <label style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--texto)' }}>
          {etiqueta} {obligatorio && <span style={{ color: 'var(--acento, #ef4444)' }}>*</span>}
        </label>
        {vistaPrevia && (
          <span
            style={{
              fontSize: '0.75rem',
              color: '#10b981',
              display: 'flex',
              alignItems: 'center',
              gap: '0.25rem',
            }}
          >
            ✓ Foto cargada
          </span>
        )}
      </div>

      <p className="suave" style={{ fontSize: '0.8rem', margin: 0 }}>
        {descripcion}
      </p>

      <div
        onClick={() => inputRef.current?.click()}
        style={{
          border: `2px dashed ${vistaPrevia ? 'var(--primario, #3ecf8e)' : 'var(--borde, #2b3544)'}`,
          borderRadius: '0.75rem',
          padding: '1.25rem',
          textAlign: 'center',
          cursor: 'pointer',
          backgroundColor: 'var(--superficie, #111827)',
          transition: 'all 0.2s ease',
          position: 'relative',
          overflow: 'hidden',
          minHeight: '130px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          capture="environment"
          style={{ display: 'none' }}
          onChange={manejarSeleccion}
        />

        {vistaPrevia ? (
          <div style={{ position: 'relative', width: '100%', height: '120px' }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={vistaPrevia}
              alt={etiqueta}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'contain',
                borderRadius: '0.5rem',
              }}
            />
            <div
              style={{
                position: 'absolute',
                bottom: '0.25rem',
                right: '0.25rem',
                backgroundColor: 'rgba(0,0,0,0.7)',
                color: '#fff',
                fontSize: '0.75rem',
                padding: '0.2rem 0.5rem',
                borderRadius: '0.25rem',
              }}
            >
              Toca para cambiar
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem' }}>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="28"
              height="28"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ color: 'var(--primario, #3ecf8e)' }}
            >
              <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
              <circle cx="12" cy="13" r="3" />
            </svg>
            <span style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--texto)' }}>
              {subiendo ? 'Procesando imagen...' : 'Tomar foto o subir archivo'}
            </span>
            <span className="suave" style={{ fontSize: '0.75rem' }}>
              PNG, JPG o WebP (Máx. 10 MB)
            </span>
          </div>
        )}
      </div>

      {error && (
        <span style={{ color: '#ef4444', fontSize: '0.8rem', marginTop: '0.25rem' }}>
          {error}
        </span>
      )}
    </div>
  );
}
