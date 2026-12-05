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
    <main className="kancha-fifa-hub fifa-form-recto" style={{ maxWidth: '46rem', margin: '0 auto' }}>
      <section className="fifa-panel">
        <div className="fifa-panel__cabecera fifa-panel__cabecera--fila">
          <div>
            <span className="fifa-panel__etiqueta">ALTA DE INSTITUCIÓN</span>
            <h1 className="kancha-titulo-equipo fifa-panel__titulo">Crear Club Deportivo</h1>
          </div>
          <Link href="/" className="fifa-btn-inline" style={{ textDecoration: 'none' }}>
            ← Volver al inicio
          </Link>
        </div>
        <FormularioCrearClub />
      </section>
    </main>
  );
}
