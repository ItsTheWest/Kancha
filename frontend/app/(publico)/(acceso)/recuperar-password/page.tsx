import Link from 'next/link';
import { FormularioSolicitarRecuperacion } from './formulario';

export const dynamic = 'force-dynamic';

export default function RecuperarPasswordPage() {
  return (
    <main>
      <div className="login-contenido">
        <div className="pasos-recuperacion" aria-label="Progreso de recuperación">
          <div className="paso-item activo">
            <span />
            1. Correo
          </div>
          <div className="paso-item">
            <span />
            2. Código
          </div>
          <div className="paso-item">
            <span />
            3. Nueva clave
          </div>
        </div>

        <h1>Recuperar clave</h1>
        <p className="sub">
          Ingresa tu correo y te enviaremos un código de seguridad de 6 caracteres.
        </p>

        <FormularioSolicitarRecuperacion />

        <div className="nota-google-clave">
          <strong>¿Te registraste con Google?</strong> Usa este mismo flujo para asignar una contraseña a tu cuenta y poder entrar también con correo y clave.
        </div>
      </div>

      <p className="pie">
        ¿Recordaste tu clave? <Link href="/login">Volver a iniciar sesión</Link>
      </p>
    </main>
  );
}
