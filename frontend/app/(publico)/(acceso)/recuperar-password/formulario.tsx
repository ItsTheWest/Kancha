'use client';

import { useActionState, useEffect } from 'react';
import { solicitarRecuperacionAction } from '../../../acciones/auth';
import { BotonDeportivo } from '../../../componentes/boton-deportivo';
import { useToast } from '../../../componentes/toast-deportivo';

export function FormularioSolicitarRecuperacion() {
  const [estado, accion, pendiente] = useActionState(solicitarRecuperacionAction, undefined);
  const { mostrarToast } = useToast();

  useEffect(() => {
    if (!estado) return;
    if (estado.error) {
      mostrarToast({ mensaje: estado.error, tipo: 'error' });
    } else if (estado.errores) {
      const primero = Object.values(estado.errores)[0];
      if (primero) mostrarToast({ mensaje: primero, tipo: 'error' });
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
