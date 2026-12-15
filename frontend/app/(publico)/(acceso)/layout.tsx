import type { ReactNode } from 'react';
import { ShellAcceso } from '../../componentes/navegacion/shell-acceso';
import './acceso.css';

// Agrupa login y registro: comparten el carrusel y el marco de dos paneles.
export default function LayoutAcceso({ children }: { children: ReactNode }) {
  return <ShellAcceso>{children}</ShellAcceso>;
}
