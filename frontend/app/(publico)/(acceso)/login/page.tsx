import Link from 'next/link';
import { rutaSegura } from '../../../../lib/cookies';
import { DisparadorToast } from '../../../componentes/ui/toast-deportivo';
import { BotonGoogle } from '../../boton-google';
import { FormularioLogin } from './formulario';

export const dynamic = 'force-dynamic';

const ERRORES: Record<string, string> = {
  google: 'No pudimos iniciar sesión con Google. Inténtalo de nuevo.',
  google_vinculado: 'Ese correo ya está vinculado a otra cuenta de Google.',
  correo_en_uso: 'Ya existe una cuenta con este correo. Inicia sesión con tus credenciales.',
  demasiados_intentos: 'Demasiados intentos con Google en poco tiempo. Espera unos minutos antes de reintentar.',
};

const EXITOS: Record<string, string> = {
  password_actualizada: 'Tu contraseña ha sido actualizada exitosamente. Inicia sesión con tu nueva clave.',
};

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ siguiente?: string; error?: string; exito?: string }>;
}) {
  const { siguiente, error, exito } = await searchParams;
  const destino = rutaSegura(siguiente);

  return (
    <main>
      <DisparadorToast
        mensaje={exito && EXITOS[exito] ? EXITOS[exito] : null}
        tipo="exito"
        titulo="CLAVE ACTUALIZADA"
      />
      <DisparadorToast
        mensaje={error && ERRORES[error] ? ERRORES[error] : null}
        tipo="error"
        titulo="ERROR DE ACCESO"
      />

      <div className="login-contenido">
        <h1>Iniciar sesión</h1>
        <p className="sub">Inicia sesión para continuar</p>

        <FormularioLogin siguiente={destino} />
        <BotonGoogle siguiente={destino === '/' ? undefined : destino} />
      </div>

      <p className="pie">
        ¿No tienes cuenta? <Link href="/registro">Regístrate</Link>
      </p>
    </main>
  );
}
