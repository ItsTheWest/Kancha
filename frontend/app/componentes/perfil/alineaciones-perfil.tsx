'use client';

import { useMemo, useState } from 'react';
import type { AlineacionClub, CategoriaClub } from '../../../lib/api';
import {
  CanchaDeporteSVG,
  claseCanchaDeporte,
  IconoJugadorCancha,
} from '../deporte/cancha-deporte';

interface Props {
  clubNombre: string;
  deporte: string;
  categorias: CategoriaClub[];
  alineaciones: AlineacionClub[];
  categoriaPropia?: string;
}

export function AlineacionesPerfil({
  clubNombre,
  deporte,
  categorias,
  alineaciones,
  categoriaPropia,
}: Props) {
  const categoriasConAlineacion = useMemo(
    () => categorias.filter((c) => alineaciones.some((a) => a.categoriaId === c.id)),
    [categorias, alineaciones],
  );

  const categoriaInicial =
    categoriasConAlineacion.find((c) => c.nombre === categoriaPropia)?.id ??
    categoriasConAlineacion[0]?.id ??
    null;

  const [categoriaId, setCategoriaId] = useState<string | null>(categoriaInicial);
  const [alineacionId, setAlineacionId] = useState<string | null>(null);

  const delaCategoria = useMemo(
    () =>
      alineaciones
        .filter((a) => a.categoriaId === categoriaId)
        .sort((a, b) => Number(Boolean(b.esPrincipal)) - Number(Boolean(a.esPrincipal))),
    [alineaciones, categoriaId],
  );

  const activa = delaCategoria.find((a) => a.id === alineacionId) ?? delaCategoria[0] ?? null;
  const titulares = activa?.jugadores.filter((j) => j.rolConvocatoria === 'titular') ?? [];
  const suplentes = activa?.jugadores.filter((j) => j.rolConvocatoria === 'suplente') ?? [];

  return (
    <div className="kancha-panel flex flex-col gap-3">
      <div>
        <span className="kancha-panel__etiqueta">ALINEACIONES · {clubNombre.toUpperCase()}</span>
        <h3 className="kancha-titulo-equipo kancha-panel__titulo text-[1.1rem]">
          {activa ? `${activa.nombre} · ${activa.esquema}` : 'Sin alineaciones'}
        </h3>
      </div>

      {categoriasConAlineacion.length === 0 ? (
        <p className="suave m-0 text-sm">Tu club aún no ha armado alineaciones.</p>
      ) : (
        <>
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="División">
            {categoriasConAlineacion.map((c) => (
              <button
                key={c.id}
                type="button"
                role="tab"
                aria-selected={c.id === categoriaId}
                onClick={() => {
                  setCategoriaId(c.id);
                  setAlineacionId(null);
                }}
                className={`boton boton-chico w-auto ${c.id === categoriaId ? '' : 'boton-secundario'}`}
              >
                {c.nombre}
                {c.nombre === categoriaPropia ? ' · Mi división' : ''}
              </button>
            ))}
          </div>

          {delaCategoria.length > 1 && (
            <div className="flex flex-wrap gap-1.5">
              {delaCategoria.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setAlineacionId(a.id)}
                  className={`kancha-btn-inline${a.id === activa?.id ? ' activo' : ''}`}
                >
                  {a.esPrincipal ? '★ ' : ''}
                  {a.nombre}
                </button>
              ))}
            </div>
          )}

          {activa && (
            <>
              <div className="mx-auto w-full max-w-[340px]">
                <div className={`pizarra-cancha ${claseCanchaDeporte(deporte)}`}>
                  <CanchaDeporteSVG deporte={deporte} />
                  {titulares.map((j) => (
                    <div
                      key={j.miembroId}
                      className="pizarra-slot asignado"
                      style={{ left: `${j.posX}%`, top: `${j.posY}%` }}
                    >
                      <span className="pizarra-slot__icono">
                        <IconoJugadorCancha
                          asignado
                          dorsal={
                            j.numeroCamiseta != null
                              ? String(j.numeroCamiseta)
                              : j.nombres?.[0]?.toUpperCase()
                          }
                          size={32}
                        />
                        {j.esCapitan && <span className="kancha-nodo-jugador__cap">C</span>}
                      </span>
                      <span className="kancha-nodo-jugador__nombre">
                        {j.nombres?.trim().split(/\s+/)[0]}
                      </span>
                      <span className="kancha-nodo-jugador__pos">{j.posicionTactica}</span>
                    </div>
                  ))}
                </div>
              </div>

              {suplentes.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  <span className="kancha-panel__etiqueta w-full">SUPLENTES</span>
                  {suplentes.map((j) => (
                    <span key={j.miembroId} className="kancha-badge">
                      {j.numeroCamiseta != null ? `#${j.numeroCamiseta} ` : ''}
                      {j.nombres} {j.apellidos}
                    </span>
                  ))}
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
