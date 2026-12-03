'use client';

import { useActionState, useEffect, useRef } from 'react';
import { solicitarRecuperacionAction } from '../../../acciones/auth';
import { BotonDeportivo } from '../../../componentes/boton-deportivo';
import { resumirErroresFormulario, useToast } from '../../../componentes/toast-deportivo';

export function FormularioSolicitarRecuperacion() {
  const [estado, accion, pendiente] = useActionState(solicitarRecuperacionAction, undefined);
  const { mostrarToast } = useToast();
  const ultimoEstadoRef = useRef(estado);

  useEffect(() => {
    if (!estado || estado === ultimoEstadoRef.current) return;
    ultimoEstadoRef.current = estado;

    if (estado.error) {
      mostrarToast({ mensaje: estado.error, tipo: 'error' });
    } else if (estado.errores) {
      const resumen = resumirErroresFormulario(estado.errores);
      if (resumen) mostrarToast({ ...resumen, tipo: 'error' });
    }
  }, [estado, mostrarToast]);

  return (
    <form action={accion} className="formulario" noValidate>
      <label>
        Correo electrónico de tu cuenta
        <input
          type="email"
          name="correo"
          autoComplete="email"
          defaultValue={estado?.campos?.correo}
          placeholder="ejemplo@correo.com"
          required
          className={estado?.errores?.correo ? 'con-error' : undefined}
        />
        {estado?.errores?.correo && (
          <span className="error-campo" role="alert">{estado.errores.correo}</span>
        )}
      </label>

      <BotonDeportivo
        texto="Enviar código de recuperación"
        textoCargando="Enviando código…"
        cargando={pendiente}
      />
    </form>
  );
}
