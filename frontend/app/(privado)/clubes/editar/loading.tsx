import { ContenedorCarga, Skeleton, SkeletonCabecera, SkeletonCampos } from '../../../componentes/ui/skeleton';

export default function CargandoEditarClub() {
  return (
    <ContenedorCarga>
      <main className="kancha-hub kancha-form-recto">
        <section className="kancha-panel flex flex-col gap-5">
          <SkeletonCabecera tituloAncho="18rem" />
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
            <SkeletonCampos campos={5} />
            <div className="flex flex-col gap-3" aria-hidden="true">
              <Skeleton alto="11rem" />
              <div className="grid grid-cols-4 gap-2">
                {Array.from({ length: 4 }, (_, i) => (
                  <Skeleton key={i} alto="2.4rem" />
                ))}
              </div>
            </div>
          </div>
          <Skeleton ancho="10rem" alto="2.5rem" />
        </section>
      </main>
    </ContenedorCarga>
  );
}
