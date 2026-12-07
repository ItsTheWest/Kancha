import { ContenedorCarga, Skeleton, SkeletonBarraCrud, SkeletonFilasTabla } from '../../../componentes/ui/skeleton';

export default function CargandoConceptos() {
  return (
    <ContenedorCarga etiqueta="Cargando conceptos">
      <main className="kancha-hub kancha-form-recto">
        <section className="kancha-panel kancha-crud-panel">
          <div className="mb-3 flex flex-wrap gap-2" aria-hidden="true">
            {[10, 6, 8, 7].map((ancho, i) => (
              <Skeleton key={i} ancho={`${ancho}rem`} alto="2rem" />
            ))}
          </div>
          <SkeletonBarraCrud filtros={0} />
          <SkeletonFilasTabla filas={5} columnas={7} />
        </section>
      </main>
    </ContenedorCarga>
  );
}
