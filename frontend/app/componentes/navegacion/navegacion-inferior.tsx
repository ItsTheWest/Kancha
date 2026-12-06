'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  IconoClub,
  IconoInicio,
  IconoPerfil,
  IconoTrofeo,
} from '../deporte/iconos-deporte';

interface NavegacionInferiorProps {
  tieneClub?: boolean;
  puedeGestionar?: boolean;
}

export function NavegacionInferior({
  tieneClub = false,
  puedeGestionar = true,
}: NavegacionInferiorProps) {
  const ruta = usePathname();

  const items = [
    {
      href: '/',
      etiqueta: 'INICIO',
      Icono: IconoInicio,
      activo: ruta === '/',
    },
    ...(puedeGestionar
      ? [
          {
            href: tieneClub ? '/clubes/plantilla' : '/clubes/nuevo',
            etiqueta: 'MI CLUB',
            Icono: IconoClub,
            activo: ruta.startsWith('/clubes'),
          },
          {
            href: '/torneos',
            etiqueta: 'TORNEO',
            Icono: IconoTrofeo,
            activo: ruta.startsWith('/torneos'),
          },
        ]
      : []),
    {
      href: '/perfil',
      etiqueta: 'PERFIL',
      Icono: IconoPerfil,
      activo: ruta.startsWith('/perfil'),
    },
  ];

  return (
    <nav className="barra-inferior" aria-label="Navegación móvil principal">
      {items.map(({ href, etiqueta, Icono, activo }) => (
        <Link
          key={href}
          href={href}
          className={`boton-nav${activo ? ' activo' : ''}`}
          aria-current={activo ? 'page' : undefined}
        >
          <span className="boton-nav__icono">
            <Icono width={20} height={20} />
          </span>
          <span>{etiqueta}</span>
        </Link>
      ))}
    </nav>
  );
}
