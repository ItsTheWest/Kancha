'use client';

import { useMemo } from 'react';
import {
  ETIQUETA_ESTADO_PARTIDO,
  ETIQUETA_FASE,
  type FasePartido,
  type TorneoDetalle,
  type TorneoEquipo,
  type TorneoPartido,
} from '../../../../lib/torneos';
import { IconoTrofeo } from '../../../componentes/deporte/iconos-deporte';

interface Props {
  torneo: TorneoDetalle;
  equiposPorId: Map<string, TorneoEquipo>;
  alEditarPartido: (p: TorneoPartido) => void;
}

const ORDEN_RONDAS: Array<Exclude<FasePartido, 'liga' | 'grupos' | 'tercer_puesto'>> = [
  'dieciseisavos',
  'octavos',
  'cuartos',
  'semis',
  'final',
];

function EquipoSlot({
  equipo,
  placeholder,
  marcador,
  penales,
  esGanador,
}: {
  equipo: TorneoEquipo | null;
  placeholder: string | null;
  marcador: number | null;
  penales?: number;
  esGanador: boolean;
}) {
  return (
    <div
      className={`flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs ${
        esGanador
          ? 'bg-[color-mix(in_srgb,var(--color-club-primario,#e10600)_10%,transparent)] font-bold'
          : ''
      }`}
    >
      <div className="flex min-w-0 items-center gap-1.5">
        {equipo ? (
          equipo.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={equipo.logoUrl}
              alt={equipo.nombre}
              className="h-4 w-4 shrink-0 border border-[var(--borde)] object-cover"
            />
          ) : (
            <span
              className="inline-flex h-4 w-4 shrink-0 items-center justify-center text-[9px] font-extrabold text-white"
              style={{ background: equipo.colorPrimario }}
            >
              {(equipo.siglas || equipo.nombre.slice(0, 2)).toUpperCase()}
            </span>
          )
        ) : (
          <span className="inline-block h-4 w-4 shrink-0 border border-dashed border-[var(--borde)]" />
        )}
        <span className={`truncate ${equipo ? '' : 'suave italic'}`}>
          {equipo ? equipo.nombre : placeholder || 'Por definir'}
        </span>
      </div>

      <div className="flex shrink-0 items-baseline gap-1 font-mono">
        {marcador !== null ? (
          <strong className={esGanador ? 'text-[var(--color-club-primario,#e10600)]' : ''}>
            {marcador}
          </strong>
        ) : (
          <span className="suave">—</span>
        )}
        {penales !== undefined && (
          <small className="suave text-[10px]">({penales})</small>
        )}
      </div>
    </div>
  );
}

function TarjetaPartidoLlave({
  partido,
  equiposPorId,
  puedeEditar,
  alEditar,
}: {
  partido: TorneoPartido;
  equiposPorId: Map<string, TorneoEquipo>;
  puedeEditar: boolean;
  alEditar: () => void;
}) {
  const local = partido.localEquipoId ? (equiposPorId.get(partido.localEquipoId) ?? null) : null;
  const visita = partido.visitaEquipoId ? (equiposPorId.get(partido.visitaEquipoId) ?? null) : null;
  const editable = puedeEditar && !partido.esBye;

  const ganadorLocal = Boolean(partido.ganadorEquipoId && partido.ganadorEquipoId === partido.localEquipoId);
  const ganadorVisita = Boolean(partido.ganadorEquipoId && partido.ganadorEquipoId === partido.visitaEquipoId);

  const Tag = editable ? 'button' : 'div';

  return (
    <Tag
      {...(editable ? { type: 'button' as const, onClick: alEditar } : {})}
      className={`flex w-[14.5rem] flex-col border border-[var(--borde)] bg-[var(--fondo)] text-left transition-colors ${
        editable ? 'cursor-pointer hover:border-[var(--color-club-primario,#e10600)]' : ''
      } ${partido.esBye ? 'opacity-70' : ''}`}
    >
      <div className="flex items-center justify-between border-b border-[var(--borde)] px-2.5 py-1 text-[10px] tracking-[0.06em] uppercase suave">
        <span>{partido.esBye ? 'PASE DIRECTO' : ETIQUETA_ESTADO_PARTIDO[partido.estado]}</span>
        {partido.cancha && <span className="truncate max-w-[7rem]">{partido.cancha}</span>}
      </div>

      <div className="divide-y divide-[var(--borde)]">
        <EquipoSlot
          equipo={local}
          placeholder={partido.origenLocalTexto}
          marcador={partido.marcadorLocal}
          penales={partido.detalleMarcador?.penalesLocal}
          esGanador={ganadorLocal}
        />
        <EquipoSlot
          equipo={visita}
          placeholder={partido.origenVisitaTexto}
          marcador={partido.marcadorVisita}
          penales={partido.detalleMarcador?.penalesVisita}
          esGanador={ganadorVisita}
        />
      </div>
    </Tag>
  );
}

export function BracketTorneo({ torneo, equiposPorId, alEditarPartido }: Props) {
  const { rondas, tercerPuesto, campeon } = useMemo(() => {
    const porFase = new Map<FasePartido, TorneoPartido[]>();
    for (const p of torneo.partidos) {
      const lista = porFase.get(p.fase) ?? [];
      lista.push(p);
      porFase.set(p.fase, lista);
    }

    const rondasOrdenadas = ORDEN_RONDAS.map((fase) => ({
      fase,
      partidos: (porFase.get(fase) ?? []).sort((a, b) => (a.ordenLlave ?? 0) - (b.ordenLlave ?? 0)),
    })).filter((r) => r.partidos.length > 0);

    const tercero = (porFase.get('tercer_puesto') ?? [])[0] ?? null;
    const finalP = (porFase.get('final') ?? [])[0] ?? null;
    const camp =
      finalP?.estado === 'finalizado' && finalP.ganadorEquipoId
        ? (equiposPorId.get(finalP.ganadorEquipoId) ?? null)
        : null;

    return { rondas: rondasOrdenadas, tercerPuesto: tercero, campeon: camp };
  }, [torneo.partidos, equiposPorId]);

  if (rondas.length === 0) {
    return (
      <div className="kancha-vacio">
        {torneo.modalidad === 'liga'
          ? 'Este torneo es formato Liga (tabla única), sin rama eliminatoria.'
          : 'Inicia el torneo para generar la rama de clasificación y cruces.'}
      </div>
    );
  }

  const maxPartidosPrimeraRonda = rondas[0].partidos.length;
  const alturaPistaPx = Math.max(220, maxPartidosPrimeraRonda * 108);

  return (
    <div className="flex flex-col gap-4">
      {campeon && (
        <div className="flex flex-wrap items-center justify-between gap-3 border border-[rgba(16,185,129,0.45)] bg-[rgba(16,185,129,0.1)] px-4 py-3">
          <div className="flex items-center gap-3">
            <IconoTrofeo width={28} height={28} className="text-[#10b981]" />
            <div>
              <span className="kancha-panel__etiqueta text-[#10b981]">CAMPEÓN DEL TORNEO</span>
              <strong className="kancha-titulo-equipo block text-xl">{campeon.nombre}</strong>
            </div>
          </div>
          <span className="kancha-badge ok">FINALIZADO</span>
        </div>
      )}

      {torneo.modalidad === 'grupos_eliminatoria' && (
        <p className="suave m-0 text-xs">
          Rama de clasificación: cuando finalice la fase de grupos, los clasificados ocuparán automáticamente cada
          cruce. {torneo.puedeEditar ? 'Haz clic en cualquier partido para cargar marcador o definir penales.' : ''}
        </p>
      )}

      <div className="overflow-x-auto pb-2">
        <div className="inline-flex min-w-full items-stretch gap-6">
          {rondas.map((ronda, rIdx) => {
            const esUltima = rIdx === rondas.length - 1;
            return (
              <div key={ronda.fase} className="flex flex-col gap-2">
                <div className="border-b border-[var(--borde)] pb-1.5 text-center">
                  <span className="kancha-panel__etiqueta">{ETIQUETA_FASE[ronda.fase].toUpperCase()}</span>
                </div>

                <div
                  className="flex flex-col justify-around gap-3"
                  style={{ minHeight: `${alturaPistaPx}px` }}
                >
                  {ronda.partidos.map((p) => (
                    <div key={p.id} className="relative flex items-center">
                      <TarjetaPartidoLlave
                        partido={p}
                        equiposPorId={equiposPorId}
                        puedeEditar={torneo.puedeEditar}
                        alEditar={() => alEditarPartido(p)}
                      />
                      {!esUltima && (
                        <span
                          aria-hidden="true"
                          className="h-px w-6 shrink-0 bg-[var(--borde)]"
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {tercerPuesto && (
        <div className="border-t border-[var(--borde)] pt-3">
          <span className="kancha-panel__etiqueta mb-2 block">PARTIDO POR EL 3ER PUESTO</span>
          <TarjetaPartidoLlave
            partido={tercerPuesto}
            equiposPorId={equiposPorId}
            puedeEditar={torneo.puedeEditar}
            alEditar={() => alEditarPartido(tercerPuesto)}
          />
        </div>
      )}
    </div>
  );
}
