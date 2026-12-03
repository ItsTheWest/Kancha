'use client';

import Link from 'next/link';
import { type FormEvent, useState } from 'react';
import {
  type Errores,
  datosDe,
  validarCorreo,
  validarPassword,
  validarTelefono,
} from '@/lib/validacion';
import Campo from './Campo';
import Marca from './Marca';

export default function FormRegistro() {
  const [errores, setErrores] = useState<Errores>({});
  const [aviso, setAviso] = useState('');

  function alEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const d = datosDe(evento.currentTarget);
    const nuevos: Errores = {};

    if (!d.nombres?.trim()) nuevos.nombres = 'Escribe tu nombre.';
    if (!d.apellidos?.trim()) nuevos.apellidos = 'Escribe tu apellido.';
    const correo = validarCorreo(d.correo ?? '');
    if (correo) nuevos.correo = correo;
    const telefono = validarTelefono(d.telefono ?? '');
    if (telefono) nuevos.telefono = telefono;
    const password = validarPassword(d.password ?? '');
    if (password) nuevos.password = password;
    else if (d.password !== d.confirmacion) nuevos.confirmacion = 'Las contraseñas no coinciden.';

    setErrores(nuevos);
    // El endpoint de registro llega en la siguiente etapa del backend.
    setAviso(Object.keys(nuevos).length ? '' : 'Datos válidos. El registro se conecta al API en la siguiente etapa.');
  }

  return (
    <>
      <Marca />
      <h1 className="auth__titulo">Crea tu cuenta</h1>
      <p className="auth__sub">Un solo perfil para todos tus clubes y deportes.</p>

      <form className="form" onSubmit={alEnviar} noValidate>
        <div className="form__fila">
          <Campo etiqueta="Nombres" name="nombres" autoComplete="given-name" error={errores.nombres} />
          <Campo etiqueta="Apellidos" name="apellidos" autoComplete="family-name" error={errores.apellidos} />
        </div>
        <Campo
          etiqueta="Correo"
          name="correo"
          type="email"
          autoComplete="email"
          placeholder="tu@correo.com"
          error={errores.correo}
        />
        <Campo
          etiqueta="Teléfono (opcional)"
          name="telefono"
          type="tel"
          autoComplete="tel"
          placeholder="+584121234567"
          error={errores.telefono}
        />
        <div className="form__fila">
          <Campo
            etiqueta="Contraseña"
            name="password"
            type="password"
            autoComplete="new-password"
            ayuda="Mínimo 8 caracteres."
            error={errores.password}
          />
          <Campo
            etiqueta="Confirmar contraseña"
            name="confirmacion"
            type="password"
            autoComplete="new-password"
            error={errores.confirmacion}
          />
        </div>
        <button className="boton" type="submit">
          Crear cuenta
        </button>
        {aviso && (
          <p className="aviso" role="status">
            {aviso}
          </p>
        )}
      </form>

      <p className="auth__cambio">
        ¿Ya tienes cuenta? <Link href="/login">Inicia sesión</Link>
      </p>
    </>
  );
}
