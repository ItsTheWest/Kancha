'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { CarruselMarca } from './carrusel-marca';
import { BotonTema, PaginaAcceso } from './tema-acceso';

// El layout permanece montado al navegar entre /login y /registro, así que los dos
// paneles son los mismos elementos del DOM y la transición CSS los desliza de lado:
// en el login el formulario va a la izquierda; en el registro, a la derecha.
export function ShellAcceso({ children }: { children: ReactNode }) {
  const ruta = usePathname();
  const modo = ruta.startsWith('/registro') ? 'registro' : 'login';

  return (
    <PaginaAcceso modo={modo}>
      <div className="acceso__formulario">
        <header className="login-cabecera">
          <img className="login-logo logo-tema-oscuro" src="/kancha-wordmark-claro.png" alt="Kancha" width={1072} height={235} />
          <img className="login-logo logo-tema-claro" src="/kancha-wordmark-oscuro.png" alt="Kancha" width={1072} height={235} />
          <BotonTema />
        </header>
        {/* La key reinicia la animación de entrada del contenido en cada cambio de pantalla. */}
        <div className="acceso__contenido" key={modo}>
          {children}
        </div>
      </div>
      <div className="acceso__carrusel">
        <CarruselMarca />
      </div>
    </PaginaAcceso>
  );
}
