'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  IconoAlineaciones,
  IconoCategorias,
  IconoClub,
  IconoInicio,
  IconoPerfil,
  IconoPlantilla,
} from './iconos-deporte';

interface NavegacionInferiorProps {
  tieneClub?: boolean;
}

export function NavegacionInferior({ tieneClub = false }: NavegacionInferiorProps) {
  const ruta = usePathname();

  const items = tieneClub
    ? [
        {
          href: '/',
          etiqueta: 'Inicio',
          Icono: IconoInicio,
          activo: ruta === '/',
        },
        {
          href: '/clubes/categorias',
          etiqueta: 'Categorías',
          Icono: IconoCategorias,
          activo: ruta.startsWith('/clubes/categorias'),
        },
        {
          href: '/clubes/plantilla',
          etiqueta: 'Plantilla',
          Icono: IconoPlantilla,
          activo: ruta.startsWith('/clubes/plantilla'),
        },
        {
          href: '/clubes/alineaciones',
          etiqueta: 'Pizarra',
          Icono: IconoAlineaciones,
          activo: ruta.startsWith('/clubes/alineaciones'),
        },
        {
          href: '/perfil',
          etiqueta: 'Perfil',
          Icono: IconoPerfil,
          activo: ruta.startsWith('/perfil'),
        },
      ]
    : [
        {
          href: '/',
          etiqueta: 'Inicio',
          Icono: IconoInicio,
          activo: ruta === '/',
        },
        {
          href: '/clubes/nuevo',
          etiqueta: 'Crear club',
          Icono: IconoClub,
          activo: ruta.startsWith('/club'),
        },
        {
          href: '/perfil',
          etiqueta: 'Perfil',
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
