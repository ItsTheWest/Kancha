'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';

export type TipoToast = 'error' | 'exito' | 'advertencia' | 'info';

export interface EntradaToast {
  titulo?: string;
  mensaje: string;
  tipo?: TipoToast;
  duracionMs?: number;
}

interface ToastItem extends Required<EntradaToast> {
  id: number;
  saliendo: boolean;
}

interface ContextoToastValor {
  mostrarToast: (entrada: EntradaToast) => void;
}

const ContextoToast = createContext<ContextoToastValor>({
  mostrarToast: () => {},
});

const ETIQUETAS_DEFECTO: Record<TipoToast, string> = {
  error: 'FALTA // REVISA TUS DATOS',
  exito: 'GOL // OPERACIÓN EXITOSA',
  advertencia: 'TARJETA AMARILLA // AVISO',
  info: 'PIZARRA // INFORMACIÓN',
};

function IconoToast({ tipo }: { tipo: TipoToast }) {
  if (tipo === 'exito') {
    return (
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        <polyline points="9 12 11.5 14.5 15.5 9.5" />
      </svg>
    );
  }
  if (tipo === 'advertencia') {
    return (
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="6" y="3" width="12" height="18" rx="2" />
      </svg>
    );
  }
  if (tipo === 'info') {
    return (
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <line x1="12" y1="16" x2="12" y2="12" />
        <circle cx="12" cy="8" r="0.7" fill="currentColor" />
      </svg>
    );
  }
  // Error: tarjeta roja / alerta deportiva
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="6" y="3" width="12" height="18" rx="2" fill="currentColor" fillOpacity="0.22" />
      <line x1="12" y1="8.5" x2="12" y2="13" />
      <circle cx="12" cy="16.2" r="0.8" fill="currentColor" />
    </svg>
  );
}

export function ProveedorToast({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const contadorRef = useRef(0);
  const timersRef = useRef<Map<number, number[]>>(new Map());

  const limpiarTimers = useCallback((id: number) => {
    const lista = timersRef.current.get(id);
    if (lista) {
      lista.forEach((t) => window.clearTimeout(t));
      timersRef.current.delete(id);
    }
  }, []);

  const cerrarToast = useCallback(
    (id: number) => {
      limpiarTimers(id);
      setToasts((prev) => prev.map((t) => (t.id === id ? { ...t, saliendo: true } : t)));
      const tSalida = window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 280);
      timersRef.current.set(id, [tSalida]);
    },
    [limpiarTimers],
  );

  const mostrarToast = useCallback(
    ({ titulo, mensaje, tipo = 'error', duracionMs = 4600 }: EntradaToast) => {
      const id = ++contadorRef.current;
      const item: ToastItem = {
        id,
        titulo: titulo || ETIQUETAS_DEFECTO[tipo],
        mensaje,
        tipo,
        duracionMs,
        saliendo: false,
      };

      setToasts((prev) => [...prev.slice(-3), item]);

      const tAuto = window.setTimeout(() => {
        cerrarToast(id);
      }, duracionMs);
      timersRef.current.set(id, [tAuto]);
    },
    [cerrarToast],
  );

  useEffect(() => {
    const mapa = timersRef.current;
    return () => {
      mapa.forEach((lista) => lista.forEach((t) => window.clearTimeout(t)));
      mapa.clear();
    };
  }, []);

  return (
    <ContextoToast.Provider value={{ mostrarToast }}>
      {children}
      <div className="kancha-toast-contenedor" aria-live="polite" aria-atomic="true">
        {toasts.map((t) => (
          <div
            key={t.id}
            role={t.tipo === 'error' ? 'alert' : 'status'}
            className={`kancha-toast kancha-toast--${t.tipo}${t.saliendo ? ' saliendo' : ''}`}
          >
            <div className="kancha-toast__icono">
              <IconoToast tipo={t.tipo} />
            </div>

            <div className="kancha-toast__cuerpo">
              <div className="kancha-toast__titulo">{t.titulo}</div>
              <div className="kancha-toast__mensaje">{t.mensaje}</div>
            </div>

            <button
              type="button"
              className="kancha-toast__cerrar"
              onClick={() => cerrarToast(t.id)}
              aria-label="Cerrar notificación"
            >
              ×
            </button>

            <span
              className="kancha-toast__progreso"
              style={{ animationDuration: `${t.duracionMs}ms` }}
              aria-hidden="true"
            />
          </div>
        ))}
      </div>
    </ContextoToast.Provider>
  );
}

export function useToast() {
  return useContext(ContextoToast);
}

/** Dispara un toast automáticamente desde props de servidor (ej. errores por query param). */
export function DisparadorToast({
  mensaje,
  tipo = 'error',
  titulo,
}: {
  mensaje: string | null | undefined;
  tipo?: TipoToast;
  titulo?: string;
}) {
  const { mostrarToast } = useToast();
  const ultimoMensaje = useRef<string | null>(null);

  useEffect(() => {
    if (mensaje && mensaje !== ultimoMensaje.current) {
      ultimoMensaje.current = mensaje;
      mostrarToast({ mensaje, tipo, titulo });
    }
  }, [mensaje, tipo, titulo, mostrarToast]);

  return null;
}
