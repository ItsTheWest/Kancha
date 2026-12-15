import Link from 'next/link';
import { redirect } from 'next/navigation';
import { FormularioConfirmarRecuperacion } from './formulario';

export const dynamic = 'force-dynamic';

export default async function ConfirmarRecuperacionPage({
  searchParams,
}: {
  searchParams: Promise<{ correo?: string }>;
}) {
  const { correo } = await searchParams;
  if (!correo) {
    redirect('/recuperar-password');
  }

  return (
    <main>
      <div className="login-contenido">
        <FormularioConfirmarRecuperacion correoInicial={correo} />
      </div>

      <p className="pie">
        ¿Prefieres intentar de nuevo? <Link href="/login">Volver a iniciar sesión</Link>
      </p>
    </main>
  );
}
