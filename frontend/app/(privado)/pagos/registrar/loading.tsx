import { ContenedorCarga, Skeleton } from '../../../componentes/ui/skeleton';

export default function CargandoRegistrarPago() {
  return (
    <ContenedorCarga etiqueta="Cargando registro de pago">
      <main className="kancha-hub kancha-form-recto">
        <div className="grid gap-3 lg:grid-cols-[minmax(22rem,26rem)_minmax(0,1fr)]" aria-hidden="true">
          <section className="kancha-panel flex flex-col gap-3">
            <Skeleton ancho="9rem" alto="0.7rem" />
            <Skeleton ancho="14rem" alto="1.6rem" />
            <Skeleton alto="2.8rem" />
            <Skeleton alto="2.8rem" />
            <Skeleton alto="2.8rem" />
            <Skeleton alto="5rem" />
            <Skeleton alto="2.8rem" />
          </section>
          <section className="kancha-panel flex flex-col gap-3">
            <Skeleton ancho="10rem" alto="0.7rem" />
            <Skeleton ancho="16rem" alto="1.6rem" />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {Array.from({ length: 4 }, (_, i) => (
                <Skeleton key={i} alto="4.5rem" />
              ))}
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }, (_, i) => (
                <Skeleton key={i} alto="6.5rem" />
              ))}
            </div>
          </section>
        </div>
      </main>
    </ContenedorCarga>
  );
}
