'use client';

import Link from 'next/link';
import { useState } from 'react';
import { BotonDeportivo } from '../../componentes/ui/boton-deportivo';
import { FondoRegistro } from '../../componentes/acceso/fondo-registro';

export default function PreviewBotonPage() {
  const [activo, setActivo] = useState(true);

  return (
    <div className="kancha-onboarding" data-tema-privado="oscuro">
      <FondoRegistro />

      <div className="kancha-onboarding__centro">
        <div className="kancha-onboarding__marco">
          <div className="kancha-onboarding__logo">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/kancha-wordmark-claro.png"
              alt="Kancha"
              className="kancha-onboarding__wordmark"
            />
          </div>

          <h1 className="kancha-onboarding__titulo">Vista previa de botón</h1>
          <p className="sub kancha-onboarding__sub">
            Animación infinita de canchas y balones sin ejecutar ninguna petición.
          </p>

          <div className="formulario">
            <BotonDeportivo
              type="button"
              texto="Iniciar sesión"
              textoCargando="Cargando"
              cargando={activo}
            />

            <button
              type="button"
              className="boton boton-secundario"
              onClick={() => setActivo((prev) => !prev)}
            >
              {activo ? 'Pausar animación' : 'Reanudar animación infinita'}
            </button>

            <p className="pie">
              <Link href="/login">Volver a iniciar sesión</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
