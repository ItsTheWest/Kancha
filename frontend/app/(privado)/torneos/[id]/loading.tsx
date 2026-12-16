import { ContenedorCarga, Skeleton, SkeletonCabecera } from '../../../componentes/ui/skeleton';

export default function CargandoDetalleTorneo() {
  return (
    <ContenedorCarga etiqueta="Cargando torneo">
      <main className="kancha-hub kancha-form-recto">
        <div className="kancha-panel flex flex-col gap-3">
          <SkeletonCabecera tituloAncho="22rem" />
          <div className="flex gap-2">
            <Skeleton ancho="7rem" alto="2.1rem" />
            <Skeleton ancho="7rem" alto="2.1rem" />
            <Skeleton ancho="7rem" alto="2.1rem" />
          </div>
        </div>
        <div className="kancha-panel">
          <Skeleton alto="16rem" />
        </div>
      </main>
    </ContenedorCarga>
  );
}
