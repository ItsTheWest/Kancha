'use client';

import Link from 'next/link';
import { type FormEvent, useState } from 'react';
import { type Errores, datosDe, validarCorreo } from '@/lib/validacion';
import Campo from './Campo';
import Marca from './Marca';

export default function FormLogin() {
  const [errores, setErrores] = useState<Errores>({});
  const [aviso, setAviso] = useState('');

  function alEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const datos = datosDe(evento.currentTarget);
    const nuevos: Errores = {};
    const errorCorreo = validarCorreo(datos.correo ?? '');
    if (errorCorreo) nuevos.correo = errorCorreo;
    if (!datos.password) nuevos.password = 'Escribe tu contraseña.';
    setErrores(nuevos);
    // El endpoint de autenticación llega en la siguiente etapa del backend.
    setAviso(Object.keys(nuevos).length ? '' : 'Datos válidos. El inicio de sesión se conecta al API en la siguiente etapa.');
  }

  return (
    <>
      <Marca />
      <h1 className="auth__titulo">Bienvenido de vuelta</h1>
      <p className="auth__sub">Entra para gestionar tu club, tus equipos y tus pagos.</p>

      <form className="form" onSubmit={alEnviar} noValidate>
        <Campo
          etiqueta="Correo"
          name="correo"
          type="email"
          autoComplete="email"
          placeholder="tu@correo.com"
          error={errores.correo}
        />
        <Campo
          etiqueta="Contraseña"
          name="password"
          type="password"
          autoComplete="current-password"
          placeholder="Tu contraseña"
          error={errores.password}
        />
        <button className="boton" type="submit">
          Iniciar sesión
        </button>
        {aviso && (
          <p className="aviso" role="status">
            {aviso}
          </p>
        )}
      </form>

      <p className="auth__cambio">
        ¿Aún no tienes cuenta? <Link href="/registro">Regístrate</Link>
      </p>
    </>
  );
}
