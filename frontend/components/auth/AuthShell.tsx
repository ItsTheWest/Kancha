'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import Carrusel from './Carrusel';

// El layout permanece montado al navegar entre /login y /registro, así que los dos
// paneles son los mismos elementos del DOM y la transición CSS los desliza de lado.
export default function AuthShell({ children }: { children: ReactNode }) {
  const ruta = usePathname();
  const modo = ruta.startsWith('/registro') ? 'registro' : 'login';

  return (
    <div className="auth" data-modo={modo}>
      <div className="auth__formulario">
        {/* La key reinicia la animación de entrada del formulario en cada cambio de pantalla. */}
        <div className="auth__contenido" key={modo}>
          {children}
        </div>
      </div>
      <div className="auth__carrusel">
        <Carrusel />
      </div>
    </div>
  );
}
