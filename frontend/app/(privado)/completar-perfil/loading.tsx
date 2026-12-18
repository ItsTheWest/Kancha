import { ContenedorCarga, Skeleton, SkeletonCampos } from '../../componentes/ui/skeleton';

export default function CargandoCompletarPerfil() {
  return (
    <ContenedorCarga>
      <main style={{ width: '100%' }} className="flex flex-col gap-5">
        <div className="flex flex-col gap-2" aria-hidden="true">
          <Skeleton ancho="14rem" alto="1.8rem" />
          <Skeleton ancho="70%" alto="0.9rem" />
        </div>
        <SkeletonCampos campos={5} />
        <Skeleton alto="2.8rem" />
      </main>
    </ContenedorCarga>
  );
}
