import Link from 'next/link';
import { DisparadorToast } from '../../../componentes/ui/toast-deportivo';
import { BotonGoogle } from '../../boton-google';
import { FormularioRegistro } from './formulario';

export const dynamic = 'force-dynamic';

const MENSAJES_ERROR: Record<string, string> = {
  correo_en_uso: 'Ya existe una cuenta con este correo electrónico. Por favor, inicia sesión.',
  cedula_en_uso: 'Ya existe una cuenta con este documento de identidad.',
  google: 'No pudimos conectar con Google. Inténtalo de nuevo.',
  google_vinculado: 'Ese correo ya está vinculado a otra cuenta.',
  demasiados_intentos: 'Demasiados intentos con Google en poco tiempo. Espera unos minutos antes de reintentar.',
};

export default async function Registro({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const aviso = error ? MENSAJES_ERROR[error] ?? 'Ocurrió un error. Inténtalo de nuevo.' : null;

  return (
    <main>
      <DisparadorToast
        mensaje={aviso}
        tipo="error"
        titulo="ERROR EN REGISTRO"
      />
      <div className="login-contenido">
        <h1>Crear cuenta</h1>
        <p className="sub">Completa tus datos para entrar a la cancha</p>
        <FormularioRegistro />
        <BotonGoogle siguiente="/?origen=registro" />
      </div>

      <p className="pie">
        ¿Ya tienes cuenta? <Link href="/login">Inicia sesión</Link>
      </p>
    </main>
  );
}
