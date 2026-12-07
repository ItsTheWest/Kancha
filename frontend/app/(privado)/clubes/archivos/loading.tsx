import { ContenedorCarga, Skeleton, SkeletonBarraCrud } from '../../../componentes/ui/skeleton';

export default function CargandoArchivos() {
  return (
    <ContenedorCarga>
      <main className="kancha-hub kancha-form-recto">
        <section className="kancha-panel kancha-crud-panel">
          <div className="mb-3 flex items-center gap-2" aria-hidden="true">
            <Skeleton ancho="8.5rem" alto="1.7rem" />
          </div>
          <SkeletonBarraCrud filtros={2} accion={false} />
          <div
            className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3 pt-3"
            aria-hidden="true"
          >
            {Array.from({ length: 10 }, (_, i) => (
              <div key={i} className="flex flex-col items-center gap-2 p-3">
                <Skeleton ancho="3.25rem" alto="3.25rem" />
                <Skeleton ancho="80%" alto="0.85rem" />
                <Skeleton ancho="45%" alto="0.7rem" />
              </div>
            ))}
          </div>
        </section>
      </main>
    </ContenedorCarga>
  );
}
