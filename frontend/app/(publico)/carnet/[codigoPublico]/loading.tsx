import { ContenedorCarga, Skeleton } from '../../../componentes/ui/skeleton';

export default function CargandoCarnetPublico() {
  return (
    <ContenedorCarga etiqueta="Cargando carnet">
      <main className="mx-auto flex w-full max-w-sm flex-col items-center gap-4 p-6" aria-hidden="true">
        <Skeleton ancho="100%" alto="28rem" />
        <Skeleton ancho="60%" alto="0.9rem" />
      </main>
    </ContenedorCarga>
  );
}
