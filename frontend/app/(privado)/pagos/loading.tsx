import { ContenedorCarga, Skeleton, SkeletonBarraCrud, SkeletonFilasTabla } from '../../componentes/ui/skeleton';

export default function CargandoPagos() {
  return (
    <ContenedorCarga etiqueta="Cargando pagos">
      <main className="kancha-hub kancha-form-recto">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6" aria-hidden="true">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="kancha-panel flex flex-col gap-2 !p-3">
              <Skeleton ancho="60%" alto="0.65rem" />
              <Skeleton ancho="75%" alto="1.5rem" />
              <Skeleton ancho="45%" alto="0.65rem" />
            </div>
          ))}
        </div>
        <section className="kancha-panel kancha-crud-panel">
          <SkeletonBarraCrud filtros={3} />
          <SkeletonFilasTabla filas={6} columnas={7} />
        </section>
      </main>
    </ContenedorCarga>
  );
}
