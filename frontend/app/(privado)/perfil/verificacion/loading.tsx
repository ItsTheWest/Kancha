import { ContenedorCarga, Skeleton, SkeletonCabecera } from '../../../componentes/ui/skeleton';

export default function CargandoVerificacion() {
  return (
    <ContenedorCarga>
      <main className="kancha-hub kancha-form-recto" style={{ maxWidth: '64rem', margin: '0 auto' }}>
        <SkeletonCabecera tituloAncho="20rem" />
        <div className="grid w-full items-start gap-5 lg:grid-cols-[280px_minmax(0,1fr)]" aria-hidden="true">
          <aside className="kancha-panel flex flex-col gap-3">
            <Skeleton ancho="5rem" alto="0.7rem" />
            <Skeleton alto="2.6rem" />
            {Array.from({ length: 3 }, (_, i) => (
              <Skeleton key={i} ancho="70%" alto="0.85rem" />
            ))}
            <div className="mt-2 flex flex-col gap-3 border-t border-[var(--borde)] pt-3">
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className="flex flex-col gap-1">
                  <Skeleton ancho="40%" alto="0.65rem" />
                  <Skeleton ancho="75%" alto="1rem" />
                </div>
              ))}
            </div>
          </aside>
          <section className="kancha-panel flex flex-col gap-3">
            <Skeleton alto="6rem" />
            <div className="grid grid-cols-2 gap-3">
              <Skeleton alto="9rem" />
              <Skeleton alto="9rem" />
            </div>
            <Skeleton alto="2.8rem" />
          </section>
        </div>
      </main>
    </ContenedorCarga>
  );
}
