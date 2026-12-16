import { ContenedorCarga, Skeleton, SkeletonCabecera } from '../../componentes/ui/skeleton';

export default function CargandoPerfil() {
  return (
    <ContenedorCarga>
      <main className="kancha-hub kancha-form-recto">
        <div className="mb-5">
          <SkeletonCabecera tituloAncho="22rem" />
        </div>
        <div
          className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[360px_minmax(0,1fr)]"
          aria-hidden="true"
        >
          <div className="flex justify-center lg:justify-start">
            <Skeleton ancho="min(360px, 100%)" alto="30rem" />
          </div>
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {Array.from({ length: 4 }, (_, i) => (
                <Skeleton key={i} alto="4.5rem" />
              ))}
            </div>
            <Skeleton alto="9rem" />
            <Skeleton alto="12rem" />
          </div>
        </div>
      </main>
    </ContenedorCarga>
  );
}
