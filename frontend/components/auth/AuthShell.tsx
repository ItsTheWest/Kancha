import type { ReactNode } from 'react';
import Carrusel from './Carrusel';

// Formulario a la izquierda y carrusel de deportes a la derecha.
export default function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="auth">
      <div className="auth__formulario">
        <div className="auth__contenido">{children}</div>
      </div>
      <div className="auth__carrusel">
        <Carrusel />
      </div>
    </div>
  );
}
