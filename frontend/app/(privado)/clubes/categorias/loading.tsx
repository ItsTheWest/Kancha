import { SkeletonVistaCrud } from '../../../componentes/ui/skeleton';

export default function CargandoCategorias() {
  return <SkeletonVistaCrud filtros={1} columnas={5} filas={5} />;
}
