import { ContenedorCarga, Skeleton } from '../../../componentes/ui/skeleton';

export default function CargandoCobro() {
  return (
    <ContenedorCarga etiqueta="Cargando cuentas y tasas">
      <main className="kancha-hub kancha-form-recto">
        <section className="kancha-panel kancha-crud-panel">
          <div className="grid gap-4 lg:grid-cols-2" aria-hidden="true">
            <div className="flex flex-col gap-4 border border-[var(--borde)] p-4">
              <Skeleton ancho="12rem" alto="0.7rem" />
              <Skeleton alto="3rem" />
              <Skeleton alto="3rem" />
              <Skeleton alto="3rem" />
              <Skeleton alto="7rem" />
            </div>
            <div className="flex flex-col gap-3 border border-[var(--borde)] p-4">
              <Skeleton ancho="10rem" alto="0.7rem" />
              <Skeleton alto="5rem" />
              <Skeleton alto="5rem" />
            </div>
          </div>
        </section>
      </main>
    </ContenedorCarga>
  );
}
