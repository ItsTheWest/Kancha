'use client';

interface PaginacionTablaProps {
  totalItems: number;
  paginaActual: number;
  porPagina?: number;
  alCambiarPagina: (pagina: number) => void;
}

export function PaginacionTabla({
  totalItems,
  paginaActual,
  porPagina = 10,
  alCambiarPagina,
}: PaginacionTablaProps) {
  if (totalItems === 0) return null;

  const totalPaginas = Math.max(1, Math.ceil(totalItems / porPagina));
  const paginaSegura = Math.min(Math.max(1, paginaActual), totalPaginas);
  const inicio = (paginaSegura - 1) * porPagina + 1;
  const fin = Math.min(totalItems, paginaSegura * porPagina);

  const paginas: number[] = [];
  for (let i = 1; i <= totalPaginas; i++) {
    paginas.push(i);
  }

  return (
    <div className="kancha-paginacion" role="navigation" aria-label="Paginación de tabla">
      <span className="kancha-paginacion__resumen">
        Mostrando <strong>{inicio}–{fin}</strong> de <strong>{totalItems}</strong>
      </span>

      {totalPaginas > 1 && (
        <div className="kancha-paginacion__controles">
          <button
            type="button"
            className="kancha-paginacion__btn"
            disabled={paginaSegura <= 1}
            onClick={() => alCambiarPagina(paginaSegura - 1)}
            aria-label="Página anterior"
          >
            ‹ Anterior
          </button>

          <div className="kancha-paginacion__numeros">
            {paginas.map((p) => (
              <button
                key={p}
                type="button"
                className={`kancha-paginacion__num${p === paginaSegura ? ' activo' : ''}`}
                onClick={() => alCambiarPagina(p)}
                aria-current={p === paginaSegura ? 'page' : undefined}
              >
                {p}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="kancha-paginacion__btn"
            disabled={paginaSegura >= totalPaginas}
            onClick={() => alCambiarPagina(paginaSegura + 1)}
            aria-label="Página siguiente"
          >
            Siguiente ›
          </button>
        </div>
      )}
    </div>
  );
}
