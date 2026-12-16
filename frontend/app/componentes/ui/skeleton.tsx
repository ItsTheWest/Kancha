import type { CSSProperties, ReactNode } from 'react';

// Bloques de carga con barrido de luz. Son componentes de servidor (sin estado),
// para usarlos tanto en `loading.tsx` como dentro de componentes de cliente.

interface SkeletonProps {
  ancho?: string | number;
  alto?: string | number;
  circulo?: boolean;
  className?: string;
  style?: CSSProperties;
}

export function Skeleton({ ancho = '100%', alto = '1rem', circulo, className = '', style }: SkeletonProps) {
  return (
    <span
      aria-hidden="true"
      className={`kancha-skeleton${circulo ? ' kancha-skeleton--circulo' : ''} ${className}`.trim()}
      style={{ width: ancho, height: alto, ...style }}
    />
  );
}

/** Envoltorio accesible: anuncia "Cargando" una sola vez a los lectores de pantalla. */
export function ContenedorCarga({
  children,
  etiqueta = 'Cargando contenido',
  className,
  style,
}: {
  children: ReactNode;
  etiqueta?: string;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-live="polite"
      className={`kancha-carga ${className ?? ""}`.trim()}
      style={style}
    >
      <span className="sr-only">{etiqueta}…</span>
      {children}
    </div>
  );
}

// Anchos variados para que las filas no parezcan una cuadrícula artificial.
const ANCHOS = ['72%', '58%', '84%', '64%', '76%', '52%'];

export function SkeletonFilasTabla({ filas = 6, columnas = 5 }: { filas?: number; columnas?: number }) {
  return (
    <div className="kancha-tabla-wrap" aria-hidden="true">
      <table className="kancha-tabla">
        <thead>
          <tr>
            {Array.from({ length: columnas }, (_, c) => (
              <th key={c}>
                <Skeleton ancho="55%" alto="0.7rem" />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: filas }, (_, f) => (
            <tr key={f}>
              {Array.from({ length: columnas }, (_, c) => (
                <td key={c}>
                  <Skeleton ancho={ANCHOS[(f + c) % ANCHOS.length]} alto="0.95rem" />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Barra superior de las vistas CRUD: buscador + filtros + acción principal. */
export function SkeletonBarraCrud({ filtros = 2, accion = true }: { filtros?: number; accion?: boolean }) {
  return (
    <div className="kancha-crud-barra" aria-hidden="true">
      <div className="kancha-crud-filtros">
        <Skeleton ancho="min(20rem, 100%)" alto="2.4rem" />
        {Array.from({ length: filtros }, (_, i) => (
          <Skeleton key={i} ancho="9.5rem" alto="2.4rem" />
        ))}
      </div>
      {accion && <Skeleton ancho="9rem" alto="2.4rem" />}
    </div>
  );
}

/** Vista CRUD completa (plantilla, categorías, archivos…). */
export function SkeletonVistaCrud({
  filtros = 2,
  columnas = 6,
  filas = 7,
  accion = true,
}: {
  filtros?: number;
  columnas?: number;
  filas?: number;
  accion?: boolean;
}) {
  return (
    <ContenedorCarga>
      <main className="kancha-hub kancha-form-recto">
        <section className="kancha-panel kancha-crud-panel">
          <SkeletonBarraCrud filtros={filtros} accion={accion} />
          <SkeletonFilasTabla filas={filas} columnas={columnas} />
        </section>
      </main>
    </ContenedorCarga>
  );
}

/** Cabecera de sección: etiqueta pequeña + título grande. */
export function SkeletonCabecera({ tituloAncho = '16rem' }: { tituloAncho?: string }) {
  return (
    <div className="flex flex-col gap-2" aria-hidden="true">
      <Skeleton ancho="8rem" alto="0.7rem" />
      <Skeleton ancho={tituloAncho} alto="1.9rem" />
    </div>
  );
}

/** Campos de formulario apilados. */
export function SkeletonCampos({ campos = 4 }: { campos?: number }) {
  return (
    <div className="flex flex-col gap-4" aria-hidden="true">
      {Array.from({ length: campos }, (_, i) => (
        <div key={i} className="flex flex-col gap-1.5">
          <Skeleton ancho="7rem" alto="0.7rem" />
          <Skeleton alto="2.5rem" />
        </div>
      ))}
    </div>
  );
}
