'use client';

import Link from 'next/link';
import { useActionState, useEffect } from 'react';
import { iniciarSesion } from '../../../acciones/auth';
import { BotonDeportivo } from '../../../componentes/boton-deportivo';
import { CampoPassword } from '../../../componentes/campo-password';
import { useToast } from '../../../componentes/toast-deportivo';

export function FormularioLogin({ siguiente }: { siguiente: string }) {
  const [estado, accion, pendiente] = useActionState(iniciarSesion, undefined);
  const { mostrarToast } = useToast();

  useEffect(() => {
    if (!estado) return;
    if (estado.error) {
      mostrarToast({
        titulo: 'NO SE PUDO INGRESAR',
        mensaje: estado.error,
        tipo: 'error',
      });
    } else if (estado.errores) {
      const primero = Object.values(estado.errores)[0];
      if (primero) {
        mostrarToast({
          titulo: 'DATOS INCOMPLETOS',
          mensaje: primero,
          tipo: 'error',
        });
      }
    }
  }, [estado, mostrarToast]);

  return (
    <form action={accion} className="formulario" noValidate>
      <input type="hidden" name="siguiente" value={siguiente} />
      <label>
        Correo electrónico
        <input
          type="email"
          name="correo"
          autoComplete="email"
          defaultValue={estado?.campos?.correo}
          required
          className={estado?.errores?.correo ? 'con-error' : undefined}
        />
        {estado?.errores?.correo && (
          <span className="error-campo" role="alert">{estado.errores.correo}</span>
        )}
      </label>

      <CampoPassword
        label="Contraseña"
        name="contrasena"
        autoComplete="current-password"
        error={estado?.errores?.contrasena}
        extraHeader={
          <Link href="/recuperar-password" style={{ fontSize: '0.8rem', textDecoration: 'none' }}>
            ¿Olvidaste tu contraseña?
          </Link>
        }
      />

      <BotonDeportivo
        texto="Iniciar sesión"
        textoCargando="Ingresando a la cancha…"
        cargando={pendiente}
      />
    </form>
  );
}
