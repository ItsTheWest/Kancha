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

const ETIQUETAS_CAMPO: Record<string, string> = {
  nombres: 'Nombres',
  apellidos: 'Apellidos',
  rol: 'Rol',
  cedula: 'Documento',
  fechaNacimiento: 'Fecha de nacimiento',
  telefono: 'Teléfono',
  correo: 'Correo electrónico',
  contrasena: 'Contraseña',
  codigo: 'Código',
  nuevaContrasena: 'Nueva contraseña',
  confirmacion: 'Confirmar contraseña',
};

export function resumirErroresFormulario(errores: Record<string, string>): {
  titulo: string;
  mensaje: string;
} | null {
  const entradas = Object.entries(errores).filter(([, v]) => Boolean(v));
  if (entradas.length === 0) return null;

  if (entradas.length === 1) {
    const [campo, detalle] = entradas[0];
    const nombreCampo = ETIQUETAS_CAMPO[campo];
    return {
      titulo: nombreCampo ? `REVISA: ${nombreCampo.toUpperCase()}` : 'REVISA EL FORMULARIO',
      mensaje: detalle,
    };
  }

  const nombres = entradas.map(([campo]) => ETIQUETAS_CAMPO[campo] ?? campo);
  const ultimo = nombres.pop();
  const listaTexto = nombres.length > 0 ? `${nombres.join(', ')} y ${ultimo}` : String(ultimo);

  return {
    titulo: `FALTAN ${entradas.length} CAMPOS`,
    mensaje: `Completa o corrige: ${listaTexto}.`,
  };
}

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
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="6" y="3" width="12" height="18" rx="2" fill="currentColor" fillOpacity="0.22" />
      <line x1="12" y1="8.5" x2="12" y2="13" />
      <circle cx="12" cy="16.2" r="0.8" fill="currentColor" />
    </svg>
  );
}

export function ProveedorToast({ children }: { children: ReactNode }) {
  const [toastActual, setToastActual] = useState<ToastItem | null>(null);
  const contadorRef = useRef(0);
  const timerAutoRef = useRef<number | null>(null);
  const timerSalidaRef = useRef<number | null>(null);

  const limpiarTimers = useCallback(() => {
    if (timerAutoRef.current !== null) {
      window.clearTimeout(timerAutoRef.current);
      timerAutoRef.current = null;
    }
    if (timerSalidaRef.current !== null) {
      window.clearTimeout(timerSalidaRef.current);
      timerSalidaRef.current = null;
    }
  }, []);

  const cerrarToast = useCallback(() => {
    limpiarTimers();
    setToastActual((prev) => (prev ? { ...prev, saliendo: true } : null));
    timerSalidaRef.current = window.setTimeout(() => {
      setToastActual(null);
      timerSalidaRef.current = null;
    }, 260);
  }, [limpiarTimers]);

  // Siempre garantiza exactamente UN solo toast activo a la vez.
  const mostrarToast = useCallback(
    ({ titulo, mensaje, tipo = 'error', duracionMs = 4600 }: EntradaToast) => {
      limpiarTimers();
      const id = ++contadorRef.current;
      setToastActual({
        id,
        titulo: titulo || ETIQUETAS_DEFECTO[tipo],
        mensaje,
        tipo,
        duracionMs,
        saliendo: false,
      });

      timerAutoRef.current = window.setTimeout(() => {
        cerrarToast();
      }, duracionMs);
    },
    [cerrarToast, limpiarTimers],
  );

  useEffect(() => limpiarTimers, [limpiarTimers]);

  return (
    <ContextoToast.Provider value={{ mostrarToast }}>
      {children}
      <div className="kancha-toast-contenedor" aria-live="polite" aria-atomic="true">
        {toastActual && (
          <div className={`kancha-toast-envoltorio${toastActual.saliendo ? ' saliendo' : ''}`} key={toastActual.id}>
            <div
              role={toastActual.tipo === 'error' ? 'alert' : 'status'}
              className={`kancha-toast kancha-toast--${toastActual.tipo}`}
            >
              <span className="kancha-toast__corte" aria-hidden="true" />
              <div className="kancha-toast__icono">
                <IconoToast tipo={toastActual.tipo} />
              </div>

              <div className="kancha-toast__cuerpo">
                <div className="kancha-toast__titulo">{toastActual.titulo}</div>
                <div className="kancha-toast__mensaje">{toastActual.mensaje}</div>
              </div>

              <button
                type="button"
                className="kancha-toast__cerrar"
                onClick={cerrarToast}
                aria-label="Cerrar notificación"
              >
                ×
              </button>

              <span
                className="kancha-toast__progreso"
                style={{ animationDuration: `${toastActual.duracionMs}ms` }}
                aria-hidden="true"
              />
            </div>
          </div>
        )}
      </div>
    </ContextoToast.Provider>
  );
}

export function useToast() {
  return useContext(ContextoToast);
}

/**
 * Dispara un toast único desde query params (?error= / ?exito=) y limpia la URL
 * inmediatamente para que al volver atrás o ir/regresar de Google no reaparezca.
 */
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
  const disparadoRef = useRef<string | null>(null);

  useEffect(() => {
    if (!mensaje) return;
    const firma = `${tipo}:${mensaje}`;
    if (disparadoRef.current === firma) return;
    disparadoRef.current = firma;

    mostrarToast({ mensaje, tipo, titulo });

    const url = new URL(window.location.href);
    if (url.searchParams.has('error') || url.searchParams.has('exito')) {
      url.searchParams.delete('error');
      url.searchParams.delete('exito');
      window.history.replaceState(null, '', url.pathname + url.search + url.hash);
    }
  }, [mensaje, tipo, titulo, mostrarToast]);

  return null;
}
