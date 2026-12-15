import { llamarApi } from '../../lib/api';

// Se oculta solo si el backend no tiene credenciales de Google configuradas.
export async function BotonGoogle({ siguiente }: { siguiente?: string }) {
  const proveedores = await llamarApi<{ google: boolean }>('/auth/proveedores');
  if (!proveedores.datos?.google) return null;

  const destino = siguiente
    ? `/api/auth/google?siguiente=${encodeURIComponent(siguiente)}`
    : '/api/auth/google';
  return (
    <>
      <div className="separador">o</div>
      {/* Enlace normal y no <Link>: es una navegación completa hacia fuera del sitio. */}
      <a className="boton boton-secundario boton-google" href={destino}>
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" className="boton-google__icono">
          <path
            fill="#4285F4"
            d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97Z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.09.73-2.48 1.16-4.22 1.16-3.24 0-5.99-2.19-6.97-5.14H1.03v3.14C3.04 21.14 7.21 24 12 24Z"
          />
          <path
            fill="#FBBC05"
            d="M5.03 14.01a7.21 7.21 0 0 1 0-4.02V6.85H1.03a11.99 11.99 0 0 0 0 10.3l4-3.14Z"
          />
          <path
            fill="#EA4335"
            d="M12 4.75c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.04 2.86 1.03 6.85l4 3.14c.98-2.95 3.73-5.14 6.97-5.14Z"
          />
        </svg>
        <span>Continuar con Google</span>
      </a>
    </>
  );
}
