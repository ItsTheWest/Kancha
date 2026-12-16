'use client';

import { useMemo, useState } from 'react';
import { formatearFechaHora } from '../../../../lib/pagos';
import {
  ETIQUETA_ESTADO_PARTIDO,
  ETIQUETA_FASE,
  type EstadoPartido,
  type FasePartido,
  type TorneoDetalle,
  type TorneoEquipo,
  type TorneoPartido,
} from '../../../../lib/torneos';
import { SelectorPersonalizado } from '../../../componentes/ui/selector-personalizado';

interface Props {
  torneo: TorneoDetalle;
  equiposPorId: Map<string, TorneoEquipo>;
  alEditarPartido: (p: TorneoPartido) => void;
}

const CLASE_ESTADO: Record<EstadoPartido, string> = {
  programado: 'kancha-badge',
  en_juego: 'kancha-badge alerta',
  finalizado: 'kancha-badge ok',
  suspendido: 'kancha-badge text-[#ef4444]',
};

export function FixtureTorneo({ torneo, equiposPorId, alEditarPartido }: Props) {
  const [filtroFase, setFiltroFase] = useState('todas');
  const [filtroGrupo, setFiltroGrupo] = useState('todos');
  const [filtroJornada, setFiltroJornada] = useState('todas');

  const { fasesPresentes, gruposPresentes, jornadasPresentes } = useMemo(() => {
    const fases = new Set<FasePartido>();
    const grupos = new Set<string>();
    const jornadas = new Set<number>();
    for (const p of torneo.partidos) {
      fases.add(p.fase);
      if (p.grupo) grupos.add(p.grupo);
      jornadas.add(p.jornada);
    }
    return {
      fasesPresentes: [...fases],
      gruposPresentes: [...grupos].sort(),
      jornadasPresentes: [...jornadas].sort((a, b) => a - b),
    };
  }, [torneo.partidos]);

  const gruposRender = useMemo(() => {
    const filtrados = torneo.partidos.filter((p) => {
      if (filtroFase !== 'todas' && p.fase !== filtroFase) return false;
      if (filtroGrupo !== 'todos' && p.grupo !== filtroGrupo) return false;
      if (filtroJornada !== 'todas' && String(p.jornada) !== filtroJornada) return false;
      return true;
    });

    const bloques = new Map<string, { clave: string; titulo: string; partidos: TorneoPartido[] }>();
    for (const p of filtrados) {
      const clave = `${p.fase}-${p.grupo ?? 'general'}-${p.jornada}`;
      const titulo = `${ETIQUETA_FASE[p.fase]}${p.grupo ? ` · Grupo ${p.grupo}` : ''} · Jornada ${p.jornada}`;
      const actual = bloques.get(clave);
      if (actual) actual.partidos.push(p);
      else bloques.set(clave, { clave, titulo, partidos: [p] });
    }
    return [...bloques.values()];
  }, [torneo.partidos, filtroFase, filtroGrupo, filtroJornada]);

  if (torneo.partidos.length === 0) {
    return (
      <div className="kancha-vacio">
        Aún no hay partidos generados. Inicia el torneo para crear el fixture completo.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="kancha-crud-filtros">
        {fasesPresentes.length > 1 && (
          <SelectorPersonalizado
            ariaLabel="Filtrar por fase"
            barra
            valor={filtroFase}
            alCambiar={setFiltroFase}
            opciones={[
              { valor: 'todas', etiqueta: 'Todas las fases' },
              ...fasesPresentes.map((f) => ({ valor: f, etiqueta: ETIQUETA_FASE[f] })),
            ]}
          />
        )}
        {gruposPresentes.length > 0 && (
          <SelectorPersonalizado
            ariaLabel="Filtrar por grupo"
            barra
            valor={filtroGrupo}
            alCambiar={setFiltroGrupo}
            opciones={[
              { valor: 'todos', etiqueta: 'Todos los grupos' },
              ...gruposPresentes.map((g) => ({ valor: g, etiqueta: `Grupo ${g}` })),
            ]}
          />
        )}
        {jornadasPresentes.length > 1 && (
          <SelectorPersonalizado
            ariaLabel="Filtrar por jornada"
            barra
            valor={filtroJornada}
            alCambiar={setFiltroJornada}
            opciones={[
              { valor: 'todas', etiqueta: 'Todas las jornadas' },
              ...jornadasPresentes.map((j) => ({ valor: String(j), etiqueta: `Jornada ${j}` })),
            ]}
          />
        )}
      </div>

      {gruposRender.length === 0 ? (
        <div className="kancha-vacio">Ningún partido coincide con los filtros elegidos.</div>
      ) : (
        <div className="flex flex-col gap-4">
          {gruposRender.map((bloque) => (
            <div key={bloque.clave} className="flex flex-col gap-2">
              <span className="kancha-panel__etiqueta">{bloque.titulo.toUpperCase()}</span>
              <div className="grid gap-2.5 md:grid-cols-2">
                {bloque.partidos.map((p) => {
                  const local = p.localEquipoId ? equiposPorId.get(p.localEquipoId) : null;
                  const visita = p.visitaEquipoId ? equiposPorId.get(p.visitaEquipoId) : null;
                  const nombreLocal = local?.nombre ?? p.origenLocalTexto ?? 'Por definir';
                  const nombreVisita = visita?.nombre ?? p.origenVisitaTexto ?? 'Por definir';
                  const tienePenales =
                    p.detalleMarcador?.penalesLocal !== undefined &&
                    p.detalleMarcador?.penalesVisita !== undefined;

                  return (
                    <div
                      key={p.id}
                      className="flex flex-col justify-between gap-2 border border-[var(--borde)] bg-[var(--fondo)] p-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <span className={CLASE_ESTADO[p.estado]}>
                          {p.esBye ? 'PASE DIRECTO' : ETIQUETA_ESTADO_PARTIDO[p.estado]}
                        </span>
                        <span className="suave">
                          {p.fechaHora ? formatearFechaHora(p.fechaHora) : 'Fecha por definir'}
                          {p.cancha ? ` · ${p.cancha}` : ''}
                        </span>
                      </div>

                      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 text-sm">
                        <div className="flex min-w-0 items-center justify-end gap-1.5 text-right">
                          <span
                            className={`truncate ${
                              p.ganadorEquipoId === p.localEquipoId ? 'font-bold' : ''
                            } ${local ? '' : 'suave italic'}`}
                          >
                            {nombreLocal}
                          </span>
                          {local && (
                            <span
                              className="inline-block h-2.5 w-2.5 shrink-0"
                              style={{ background: local.colorPrimario }}
                            />
                          )}
                        </div>

                        <div className="border border-[var(--borde)] px-2.5 py-1 text-center font-mono text-sm font-extrabold">
                          {p.marcadorLocal !== null && p.marcadorVisita !== null
                            ? `${p.marcadorLocal} - ${p.marcadorVisita}`
                            : 'vs'}
                          {tienePenales && (
                            <span className="suave block text-[10px] font-normal">
                              ({p.detalleMarcador.penalesLocal} - {p.detalleMarcador.penalesVisita} pen.)
                            </span>
                          )}
                        </div>

                        <div className="flex min-w-0 items-center gap-1.5">
                          {visita && (
                            <span
                              className="inline-block h-2.5 w-2.5 shrink-0"
                              style={{ background: visita.colorPrimario }}
                            />
                          )}
                          <span
                            className={`truncate ${
                              p.ganadorEquipoId === p.visitaEquipoId ? 'font-bold' : ''
                            } ${visita ? '' : 'suave italic'}`}
                          >
                            {nombreVisita}
                          </span>
                        </div>
                      </div>

                      {torneo.puedeEditar && !p.esBye && (
                        <div className="flex justify-end border-t border-[var(--borde)] pt-2">
                          <button
                            type="button"
                            onClick={() => alEditarPartido(p)}
                            className="kancha-btn-inline text-xs"
                          >
                            {p.estado === 'finalizado' ? 'Editar resultado' : 'Cargar resultado / fecha'}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
