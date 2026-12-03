'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { CarruselAcceso } from './carrusel-acceso';

// El layout permanece montado al navegar entre /login y /registro, así que los dos
// paneles son los mismos elementos del DOM y la transición CSS los desliza de lado:
// en el login el formulario va a la izquierda; en el registro, a la derecha.
export function ShellAcceso({ children }: { children: ReactNode }) {
  const ruta = usePathname();
  const modo = ruta.startsWith('/registro') ? 'registro' : 'login';

  return (
    <div className="acceso" data-modo={modo}>
      <div className="acceso__formulario">
        {/* La key reinicia la animación de entrada del contenido en cada cambio de pantalla. */}
        <div className="acceso__contenido" key={modo}>
          {children}
        </div>
      </div>
      <div className="acceso__carrusel">
        <CarruselAcceso />
      </div>
    </div>
  );
}
