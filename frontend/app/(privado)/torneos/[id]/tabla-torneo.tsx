'use client';

import { useState } from 'react';
import type { FilaTablaTorneo, TorneoDetalle } from '../../../../lib/torneos';
import { cerrarGruposTorneoAction } from '../../../acciones/torneos';
import { BotonDeportivo } from '../../../componentes/ui/boton-deportivo';
import { useToast } from '../../../componentes/ui/toast-deportivo';

interface Props {
  clubId: string;
  torneo: TorneoDetalle;
  alActualizar: (actualizado: TorneoDetalle) => void;
  irALlaves: () => void;
}

const CLASE_RACHA = {
  G: 'bg-[#10b981] text-white',
  E: 'bg-[#f59e0b] text-black',
  P: 'bg-[#ef4444] text-white',
} as const;

function TablaBloque({
  titulo,
  filas,
  mostrarZonaClasificacion,
}: {
  titulo: string;
  filas: FilaTablaTorneo[];
  mostrarZonaClasificacion: boolean;
}) {
  return (
    <div className="flex flex-col gap-2 border border-[var(--borde)] bg-[var(--fondo)] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="kancha-titulo-equipo m-0 text-[1.1rem]">{titulo}</h3>
        {mostrarZonaClasificacion && (
          <span className="inline-flex items-center gap-1.5 text-[11px] suave">
            <span className="inline-block h-2.5 w-2.5 bg-[#10b981]" />
            Clasifica a llaves
          </span>
        )}
      </div>

      {filas.length === 0 ? (
        <div className="kancha-vacio">Aún no hay equipos asignados a esta tabla.</div>
      ) : (
        <div className="kancha-tabla-wrap">
          <table className="kancha-tabla">
            <thead>
              <tr>
                <th className="w-10">#</th>
                <th>EQUIPO</th>
                <th className="text-center">PJ</th>
                <th className="text-center">G</th>
                <th className="text-center">E</th>
                <th className="text-center">P</th>
                <th className="text-center">GF</th>
                <th className="text-center">GC</th>
                <th className="text-center">DG</th>
                <th className="text-center">PTS</th>
                <th className="text-right">RACHA</th>
              </tr>
            </thead>
            <tbody>
              {filas.map((f) => (
                <tr
                  key={f.equipoId}
                  className={
                    f.clasificado
                      ? 'border-l-[3px] border-l-[#10b981] bg-[rgba(16,185,129,0.04)]'
                      : ''
                  }
                >
                  <td>
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center text-xs font-extrabold ${
                        f.clasificado
                          ? 'bg-[rgba(16,185,129,0.16)] text-[#10b981]'
                          : 'text-[var(--texto-suave)]'
                      }`}
                    >
                      {f.posicion}
                    </span>
                  </td>
                  <td>
                    <div className="flex items-center gap-2">
                      {f.logoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={f.logoUrl}
                          alt={f.nombre}
                          className="h-6 w-6 shrink-0 border border-[var(--borde)] object-cover"
                        />
                      ) : (
                        <span
                          className="flex h-6 w-6 shrink-0 items-center justify-center text-[10px] font-extrabold text-white"
                          style={{ background: f.colorPrimario }}
                        >
                          {(f.siglas || f.nombre.slice(0, 2)).toUpperCase()}
                        </span>
                      )}
                      <div className="flex min-w-0 items-center gap-1.5">
                        <strong className="kancha-titulo-equipo truncate text-sm">{f.nombre}</strong>
                        {f.esTemporal && <span className="kancha-badge alerta">TEMP</span>}
                      </div>
                    </div>
                  </td>
                  <td className="text-center">{f.pj}</td>
                  <td className="text-center">{f.g}</td>
                  <td className="text-center">{f.e}</td>
                  <td className="text-center">{f.p}</td>
                  <td className="text-center suave">{f.gf}</td>
                  <td className="text-center suave">{f.gc}</td>
                  <td className={`text-center font-semibold ${f.dg > 0 ? 'text-[#10b981]' : f.dg < 0 ? 'text-[#ef4444]' : 'suave'}`}>
                    {f.dg > 0 ? `+${f.dg}` : f.dg}
                  </td>
                  <td className="text-center">
                    <strong className="text-sm">{f.pts}</strong>
                  </td>
                  <td className="text-right">
                    <div className="inline-flex items-center justify-end gap-1">
                      {f.racha.length === 0 ? (
                        <span className="suave text-xs">—</span>
                      ) : (
                        f.racha.map((r, i) => (
                          <span
                            key={i}
                            className={`inline-flex h-5 w-5 items-center justify-center text-[10px] font-extrabold ${CLASE_RACHA[r]}`}
                          >
                            {r}
                          </span>
                        ))
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function TablaTorneo({ clubId, torneo, alActualizar, irALlaves }: Props) {
  const { mostrarToast } = useToast();
  const [cerrando, setCerrando] = useState(false);

  const partidosGrupos = torneo.partidos.filter((p) => p.fase === 'grupos');
  const pendientesGrupos = partidosGrupos.filter((p) => p.estado !== 'finalizado').length;
  const llaves = torneo.partidos.filter((p) => p.fase !== 'grupos' && p.fase !== 'liga');
  const llavesSinPoblar = llaves.some((p) => !p.esBye && !p.localEquipoId && !p.visitaEquipoId);
  const llavesConResultados = llaves.some((p) => !p.esBye && p.estado === 'finalizado');

  async function cerrarGrupos() {
    setCerrando(true);
    const res = await cerrarGruposTorneoAction(clubId, torneo.id);
    setCerrando(false);
    if (!res.ok) {
      mostrarToast({ tipo: 'error', titulo: 'NO SE PUDIERON ARMAR LLAVES', mensaje: res.error });
      return;
    }
    mostrarToast({
      tipo: 'exito',
      titulo: 'CLASIFICADOS DEFINIDOS',
      mensaje: 'Las llaves eliminatorias quedaron armadas con los clasificados de cada grupo.',
    });
    alActualizar(res.datos);
    irALlaves();
  }

  if (torneo.tablas.length === 0) {
    return (
      <div className="kancha-vacio">
        Este torneo es de eliminación directa; consulta la pestaña <strong>Rama / Llaves</strong>.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {torneo.modalidad === 'grupos_eliminatoria' && torneo.estado === 'en_curso' && (
        <div className="flex flex-wrap items-center justify-between gap-2 border border-[var(--borde)] bg-[var(--fondo)] px-3 py-2.5">
          <div className="text-xs">
            {pendientesGrupos > 0 ? (
              <span className="suave">
                Faltan <strong>{pendientesGrupos}</strong> partido(s) de fase de grupos para cerrar la clasificación a
                llaves.
              </span>
            ) : llavesConResultados ? (
              <span className="text-[#10b981]">
                Fase de grupos cerrada. Los cruces de llaves ya están en juego.
              </span>
            ) : (
              <span>
                Todos los partidos de grupos finalizaron.{' '}
                {llavesSinPoblar ? 'Ya puedes poblar las llaves eliminatorias.' : 'Puedes regenerar los cruces.'}
              </span>
            )}
          </div>

          {torneo.puedeEditar && pendientesGrupos === 0 && !llavesConResultados && (
            <BotonDeportivo
              type="button"
              onClick={cerrarGrupos}
              cargando={cerrando}
              texto={llavesSinPoblar ? 'Cerrar grupos y armar llaves' : 'Actualizar clasificados en llaves'}
              textoCargando="Armando llaves"
              className="boton boton-chico"
            />
          )}
        </div>
      )}

      <div className={`grid gap-3 ${torneo.tablas.length > 1 ? 'xl:grid-cols-2' : ''}`}>
        {torneo.tablas.map((t) => (
          <TablaBloque
            key={t.grupo ?? 'general'}
            titulo={t.grupo ? `GRUPO ${t.grupo}` : 'TABLA GENERAL'}
            filas={t.filas}
            mostrarZonaClasificacion={torneo.modalidad === 'grupos_eliminatoria'}
          />
        ))}
      </div>
    </div>
  );
}
