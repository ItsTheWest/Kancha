'use client';

import { useState, useRef } from 'react';
import { subirDocumento } from '../../acciones/perfil';

interface Props {
  etiqueta: string;
  descripcion: string;
  proposito: 'cedula_frontal' | 'cedula_trasera' | 'partida_nacimiento';
  alSubir: (url: string) => void;
  urlActual?: string;
  obligatorio?: boolean;
}

const TIPOS_ACEPTADOS = ['image/jpeg', 'image/png', 'image/webp'];
// Hasta este tamaño se envía el archivo original (hash idéntico si se repite la misma foto).
const TAMANO_SIN_REDUCIR = 4 * 1024 * 1024;
const LADO_MAXIMO = 2000;

function leerComoDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

// Fotos grandes o en formatos no soportados (HEIC…) se reducen a JPEG en un canvas.
async function prepararImagen(archivo: File): Promise<{ tipoMime: string; dataUrl: string }> {
  if (TIPOS_ACEPTADOS.includes(archivo.type) && archivo.size <= TAMANO_SIN_REDUCIR) {
    return { tipoMime: archivo.type, dataUrl: await leerComoDataUrl(archivo) };
  }

  const bitmap = await createImageBitmap(archivo);
  const escala = Math.min(1, LADO_MAXIMO / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * escala);
  canvas.height = Math.round(bitmap.height * escala);
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return { tipoMime: 'image/jpeg', dataUrl: canvas.toDataURL('image/jpeg', 0.9) };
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
  // Resultado del OCR del frente de la cédula: null = no aplica / aún no se sube.
  const [cedulasLeidas, setCedulasLeidas] = useState<string[] | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function manejarSeleccion(e: React.ChangeEvent<HTMLInputElement>) {
    const archivo = e.target.files?.[0];
    e.target.value = '';
    if (!archivo) return;

    setError(null);
    setCedulasLeidas(null);
    setSubiendo(true);
    alSubir('');

    try {
      const { tipoMime, dataUrl } = await prepararImagen(archivo);
      setVistaPrevia(dataUrl);

      const res = await subirDocumento({
        proposito,
        tipoMime,
        nombreArchivo: archivo.name,
        contenidoBase64: dataUrl.slice(dataUrl.indexOf(',') + 1),
      });

      if (!res.ok) {
        setVistaPrevia(null);
        setError(res.error);
        return;
      }

      setCedulasLeidas(res.cedulasDetectadas);
      alSubir(res.urlPublica);
    } catch {
      setVistaPrevia(null);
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
        {vistaPrevia && !subiendo && (
          <span
            style={{
              fontSize: '0.75rem',
              color: '#10b981',
              display: 'flex',
              alignItems: 'center',
              gap: '0.25rem',
            }}
          >
            <span>Foto cargada</span>
          </span>
        )}
      </div>

      <p className="suave" style={{ fontSize: '0.8rem', margin: 0 }}>
        {descripcion}
      </p>

      <div
        onClick={() => !subiendo && inputRef.current?.click()}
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
              {subiendo
                ? proposito === 'cedula_frontal'
                  ? 'Leyendo cédula…'
                  : 'Subiendo…'
                : 'Toca para cambiar'}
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

      {cedulasLeidas && !subiendo && (
        <span
          style={{
            fontSize: '0.8rem',
            color: cedulasLeidas.length > 0 ? 'var(--texto)' : '#f59e0b',
          }}
        >
          {cedulasLeidas.length > 0
            ? `Número leído: ${cedulasLeidas.map((n) => Number(n).toLocaleString('es-VE')).join(' / ')}`
            : 'No pudimos leer el número de cédula. Toma otra foto más nítida, con buena luz y sin reflejos.'}
        </span>
      )}

      {error && (
        <span role="alert" style={{ color: '#ef4444', fontSize: '0.8rem', marginTop: '0.25rem' }}>
          {error}
        </span>
      )}
    </div>
  );
}
