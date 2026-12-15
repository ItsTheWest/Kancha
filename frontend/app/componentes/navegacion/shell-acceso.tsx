'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { CarruselMarca } from '../acceso/carrusel-marca';
import { FondoRegistro } from '../acceso/fondo-registro';
import { BotonTema, PaginaAcceso } from './tema-acceso';

// En /login se muestran dos paneles (formulario + carrusel).
// En /registro y /recuperar-password el formulario queda centrado sobre el fondo táctico.
export function ShellAcceso({ children }: { children: ReactNode }) {
  const ruta = usePathname();
  const modo = ruta.startsWith('/registro')
    ? 'registro'
    : ruta.startsWith('/recuperar-password')
      ? 'recuperar'
      : 'login';
  const centrado = modo !== 'login';

  return (
    <PaginaAcceso modo={modo}>
      {centrado && <FondoRegistro />}

      {!centrado && (
        <div className="acceso__tema-fijo">
          <BotonTema />
        </div>
      )}

      <div className="acceso__formulario">
        <div className={centrado ? 'registro-marco' : 'login-marco'}>
          <header className={`login-cabecera${centrado ? ' login-cabecera--centrada' : ''}`}>
            <img className="login-logo logo-tema-oscuro" src="/kancha-wordmark-claro.png" alt="Kancha" width={1072} height={235} />
            <img className="login-logo logo-tema-claro" src="/kancha-wordmark-oscuro.png" alt="Kancha" width={1072} height={235} />
          </header>
          {/* La key reinicia la animación de entrada del contenido en cada cambio de pantalla. */}
          <div className="acceso__contenido" key={modo}>
            {children}
          </div>
        </div>
      </div>

      {!centrado && (
        <div className="acceso__carrusel">
          <CarruselMarca />
        </div>
      )}
    </PaginaAcceso>
  );
}
