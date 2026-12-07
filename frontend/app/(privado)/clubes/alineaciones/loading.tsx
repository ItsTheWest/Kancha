import { ContenedorCarga, Skeleton, SkeletonFilasTabla } from '../../../componentes/ui/skeleton';

export default function CargandoAlineaciones() {
  return (
    <ContenedorCarga>
      <main className="kancha-hub kancha-form-recto">
        <div className="kancha-alineaciones-viewport">
          <section className="kancha-panel kancha-cancha-columna" aria-hidden="true">
            <div className="mb-2 flex justify-center">
              <Skeleton ancho="60%" alto="1.4rem" />
            </div>
            <Skeleton alto="100%" style={{ flex: 1, minHeight: 0 }} />
            <div className="mt-2">
              <Skeleton ancho="6rem" alto="2rem" />
            </div>
          </section>

          <div className="kancha-alineaciones-der">
            <div className="flex items-center justify-between gap-2" aria-hidden="true">
              <Skeleton ancho="1.55rem" alto="1.55rem" />
              <div className="flex gap-2">
                <Skeleton ancho="9rem" alto="2.2rem" />
                <Skeleton ancho="10rem" alto="2.2rem" />
                <Skeleton ancho="6rem" alto="2.2rem" />
              </div>
            </div>
            <div className="kancha-alineaciones-subgrid">
              <section className="kancha-panel kancha-panel--scroll-interno" aria-hidden="true">
                <Skeleton ancho="9rem" alto="0.7rem" />
                <Skeleton ancho="13rem" alto="1.3rem" style={{ margin: '0.5rem 0 0.9rem' }} />
                <div className="flex flex-col gap-2">
                  {Array.from({ length: 6 }, (_, i) => (
                    <Skeleton key={i} alto="2.9rem" />
                  ))}
                </div>
              </section>
              <section className="kancha-panel kancha-panel--scroll-interno">
                <div className="mb-3 grid grid-cols-2 gap-2" aria-hidden="true">
                  <Skeleton alto="2.4rem" />
                  <Skeleton alto="2.4rem" />
                </div>
                <SkeletonFilasTabla filas={6} columnas={4} />
              </section>
            </div>
          </div>
        </div>
      </main>
    </ContenedorCarga>
  );
}
