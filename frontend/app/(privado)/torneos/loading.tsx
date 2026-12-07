import { ContenedorCarga, Skeleton, SkeletonCabecera } from '../../componentes/ui/skeleton';

export default function CargandoTorneos() {
  return (
    <ContenedorCarga>
      <main className="kancha-hub">
        <div className="kancha-seccion-cabecera">
          <SkeletonCabecera tituloAncho="20rem" />
        </div>
        <div className="kancha-bento-torneo" aria-hidden="true">
          <Skeleton alto="13rem" className="col-span-2" />
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} alto="13rem" />
          ))}
        </div>
      </main>
    </ContenedorCarga>
  );
}
