'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';

type Tema = 'oscuro' | 'claro';

const CLAVE = 'kancha-login-tema';

const ContextoTema = createContext<{ tema: Tema; alternar: () => void }>({
  tema: 'oscuro',
  alternar: () => {},
});

/** Contenedor de las pantallas de acceso. Guarda el tema elegido del panel del formulario. */
export function PaginaAcceso({
  modo,
  children,
}: {
  modo: 'login' | 'registro' | 'recuperar';
  children: ReactNode;
}) {
  const [tema, setTema] = useState<Tema>('oscuro');

  // Se lee después del montaje para no romper la hidratación del servidor.
  useEffect(() => {
    if (localStorage.getItem(CLAVE) === 'claro') setTema('claro');
  }, []);

  function alternar() {
    const siguiente: Tema = tema === 'oscuro' ? 'claro' : 'oscuro';
    setTema(siguiente);
    localStorage.setItem(CLAVE, siguiente);
  }

  return (
    <ContextoTema.Provider value={{ tema, alternar }}>
      <div className={tema === 'claro' ? 'acceso tema-claro' : 'acceso'} data-modo={modo}>
        {children}
      </div>
    </ContextoTema.Provider>
  );
}

export function BotonTema() {
  const { tema, alternar } = useContext(ContextoTema);
  const claro = tema === 'claro';
  const etiqueta = claro ? 'Cambiar a tema oscuro' : 'Cambiar a tema claro';

  return (
    <button type="button" className="login-tema" onClick={alternar} aria-label={etiqueta} title={etiqueta}>
      {claro ? (
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
        </svg>
      )}
    </button>
  );
}
