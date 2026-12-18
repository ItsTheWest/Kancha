import { ContenedorCarga, Skeleton } from '../componentes/ui/skeleton';

// Carga genérica de las vistas privadas sin skeleton propio; replica el hub de inicio.
export default function CargandoPrivado() {
  return (
    <ContenedorCarga>
      <main className="kancha-hub">
        <div className="kancha-hub-grid" aria-hidden="true">
          <Skeleton alto="100%" style={{ minHeight: '24rem' }} />
          <div className="grid grid-cols-2 gap-3" style={{ gridAutoRows: 'minmax(8rem, 1fr)' }}>
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} alto="100%" />
            ))}
          </div>
        </div>
      </main>
    </ContenedorCarga>
  );
}
