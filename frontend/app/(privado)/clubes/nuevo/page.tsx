import type { Metadata } from 'next';
import Link from 'next/link';
import { requerirSesion } from '../../../../lib/sesion';
import { FormularioCrearClub } from './formulario';

export const metadata: Metadata = {
  title: 'Crear nuevo club | Kancha',
  description: 'Registra tu club deportivo, define su logo y personaliza los colores institucionales.',
};

export const dynamic = 'force-dynamic';

export default async function PaginaCrearClub() {
  await requerirSesion();

  return (
    <main className="kancha-hub kancha-form-recto" style={{ maxWidth: '46rem', margin: '0 auto' }}>
      <section className="kancha-panel">
        <div className="kancha-panel__cabecera kancha-panel__cabecera--fila">
          <div>
            <span className="kancha-panel__etiqueta">ALTA DE INSTITUCIÓN</span>
            <h1 className="kancha-titulo-equipo kancha-panel__titulo">Crear Club Deportivo</h1>
          </div>
          <Link href="/" className="kancha-btn-inline" style={{ textDecoration: 'none' }}>
            ← Volver al inicio
          </Link>
        </div>
        <FormularioCrearClub />
      </section>
    </main>
  );
}
