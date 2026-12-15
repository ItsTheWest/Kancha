'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { unirseConCodigoAction } from '../../acciones/clubes';

function extraerCodigo(texto: string): string {
  const limpio = texto.trim();
  if (!/[/?]/.test(limpio)) return limpio;
  try {
    const url = new URL(limpio.includes('://') ? limpio : `https://${limpio}`);
    const param = url.searchParams.get('codigo') ?? url.searchParams.get('code');
    if (param) return param;
    return url.pathname.split('/').filter(Boolean).pop() ?? limpio;
  } catch {
    return limpio;
  }
}

export function UnirseClubCodigo({ alUnirse }: { alUnirse?: () => void } = {}) {
  const router = useRouter();
  const [codigo, setCodigo] = useState('');
  const [procesando, setProcesando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);

  async function manejarSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setExito(null);
    if (!codigo.trim()) return;

    setProcesando(true);
    try {
      const res = await unirseConCodigoAction(extraerCodigo(codigo));
      if (!res.ok) {
        setError(res.error);
      } else {
        setExito(`¡Te uniste a ${res.clubNombre}!`);
        setCodigo('');
        router.refresh();
        alUnirse?.();
      }
    } finally {
      setProcesando(false);
    }
  }

  return (
    <form onSubmit={manejarSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', marginTop: '0.85rem' }}>
      <div style={{ display: 'flex', gap: '0.5rem' }}>
        <input
          type="text"
          value={codigo}
          onChange={(e) => setCodigo(e.target.value)}
          placeholder="Código o enlace de invitación"
          maxLength={300}
          style={{ flex: 1, minWidth: 0 }}
        />
        <button type="submit" className="boton boton-secundario boton-chico" disabled={procesando}>
          {procesando ? 'Uniendo…' : 'Unirme'}
        </button>
      </div>
      {error && (
        <span className="error-campo" role="alert">
          {error}
        </span>
      )}
      {exito && (
        <span style={{ color: 'var(--ok)', fontSize: '0.82rem', fontWeight: 600 }} role="status">
          {exito}
        </span>
      )}
    </form>
  );
}
