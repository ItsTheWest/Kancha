import { ContenedorCarga, Skeleton, SkeletonCabecera, SkeletonCampos } from '../../../componentes/ui/skeleton';

export default function CargandoNuevoClub() {
  return (
    <ContenedorCarga>
      <main className="kancha-hub kancha-form-recto" style={{ maxWidth: '46rem', margin: '0 auto' }}>
        <section className="kancha-panel flex flex-col gap-5">
          <SkeletonCabecera tituloAncho="15rem" />
          <SkeletonCampos campos={4} />
          <Skeleton alto="2.8rem" />
        </section>
      </main>
    </ContenedorCarga>
  );
}
