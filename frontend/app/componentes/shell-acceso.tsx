import type { ReactNode } from 'react';
import { CarruselAcceso } from './carrusel-acceso';

// Formulario a la izquierda y carrusel de deportes a la derecha.
export function ShellAcceso({ children }: { children: ReactNode }) {
  return (
    <div className="acceso">
      <div className="acceso__formulario">
        <div className="acceso__contenido">{children}</div>
      </div>
      <div className="acceso__carrusel">
        <CarruselAcceso />
      </div>
    </div>
  );
}
