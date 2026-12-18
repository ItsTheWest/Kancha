'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { formatearFechaCorta } from '../../../../lib/pagos';
import {
  ETIQUETA_DEPORTE,
  ETIQUETA_ESTADO_TORNEO,
  ETIQUETA_MODALIDAD,
  type EstadoTorneo,
  type TorneoDetalle,
  type TorneoEquipo,
  type TorneoPartido,
} from '../../../../lib/torneos';
import {
  eliminarTorneoAction,
  iniciarTorneoAction,
  obtenerTorneoDetalle,
} from '../../../acciones/torneos';
import { BotonDeportivo } from '../../../componentes/ui/boton-deportivo';
import { ModalConfirmacion } from '../../../componentes/ui/modal-confirmacion';
import { useToast } from '../../../componentes/ui/toast-deportivo';
import { ModalConfigurarTorneo } from '../modal-configurar-torneo';
import { BracketTorneo } from './bracket-torneo';
import { FixtureTorneo } from './fixture-torneo';
import { GestorEquiposTorneo } from './gestor-equipos-torneo';
import { ModalResultadoPartido } from './modal-resultado-partido';
import { TablaTorneo } from './tabla-torneo';

export type PestanaTorneo = 'resumen' | 'equipos' | 'tabla' | 'llaves' | 'fixture';

interface Props {
  clubId: string;
  deporteClub: string;
  torneoInicial: TorneoDetalle;
  pestanaInicial: PestanaTorneo;
}

const CLASE_ESTADO: Record<EstadoTorneo, string> = {
  borrador: 'kancha-badge',
  inscripcion: 'kancha-badge alerta',
  en_curso: 'kancha-badge ok',
  finalizado: 'kancha-badge base',
};

function pestanaPorDefecto(torneo: TorneoDetalle, solicitada: PestanaTorneo): PestanaTorneo {
  if (solicitada !== 'resumen') {
    if (solicitada === 'tabla' && torneo.modalidad === 'eliminatoria') return 'llaves';
    if (solicitada === 'llaves' && torneo.modalidad === 'liga') return 'tabla';
    return solicitada;
  }
  if (torneo.estado === 'borrador' || torneo.estado === 'inscripcion') return 'equipos';
  if (torneo.modalidad === 'eliminatoria') return 'llaves';
  if (torneo.modalidad === 'liga') return 'tabla';
  return 'resumen';
}

export function VistaTorneo({ clubId, deporteClub, torneoInicial, pestanaInicial }: Props) {
  const router = useRouter();
  const { mostrarToast } = useToast();
  const [torneo, setTorneo] = useState(torneoInicial);
  const [pestana, setPestana] = useState<PestanaTorneo>(() =>
    pestanaPorDefecto(torneoInicial, pestanaInicial),
  );
  const [modalConfig, setModalConfig] = useState(false);
  const [partidoEditando, setPartidoEditando] = useState<TorneoPartido | null>(null);
  const [iniciando, setIniciando] = useState(false);
  const [confirmarEliminar, setConfirmarEliminar] = useState(false);
  const [eliminando, setEliminando] = useState(false);

  const equiposPorId = useMemo(() => {
    const mapa = new Map<string, TorneoEquipo>();
    for (const eq of torneo.equipos) mapa.set(eq.id, eq);
    return mapa;
  }, [torneo.equipos]);

  async function recargar() {
    const res = await obtenerTorneoDetalle(clubId, torneo.id);
    if (res.ok) setTorneo(res.datos);
  }

  async function iniciar() {
    setIniciando(true);
    const res = await iniciarTorneoAction(clubId, torneo.id);
    setIniciando(false);
    if (!res.ok) {
      mostrarToast({ tipo: 'error', titulo: 'NO SE PUDO INICIAR', mensaje: res.error });
      return;
    }
    setTorneo(res.datos);
    mostrarToast({
      tipo: 'exito',
      titulo: 'TORNEO INICIADO',
      mensaje: 'Se generaron los partidos y el cuadro del torneo.',
    });
    setPestana(
      res.datos.modalidad === 'eliminatoria'
        ? 'llaves'
        : res.datos.modalidad === 'grupos_eliminatoria'
          ? 'resumen'
          : 'tabla',
    );
  }

  async function confirmarBorrado() {
    setEliminando(true);
    const res = await eliminarTorneoAction(clubId, torneo.id);
    setEliminando(false);
    if (!res.ok) {
      mostrarToast({ tipo: 'error', titulo: 'NO SE PUDO ELIMINAR', mensaje: res.error });
      return;
    }
    mostrarToast({ tipo: 'exito', titulo: 'TORNEO ELIMINADO', mensaje: torneo.nombre });
    router.push('/torneos');
  }

  const puedeIniciar =
    torneo.puedeEditar &&
    (torneo.estado === 'borrador' || torneo.estado === 'inscripcion') &&
    torneo.equipos.length >= 2;

  const pestanas: Array<{ id: PestanaTorneo; etiqueta: string; visible: boolean }> = [
    {
      id: 'resumen',
      etiqueta: 'Clasificación (Tablas + Llaves)',
      visible: torneo.modalidad === 'grupos_eliminatoria',
    },
    { id: 'tabla', etiqueta: 'Tablas', visible: torneo.modalidad !== 'eliminatoria' },
    { id: 'llaves', etiqueta: 'Rama / Llaves', visible: torneo.modalidad !== 'liga' },
    { id: 'fixture', etiqueta: `Fixture (${torneo.partidos.length})`, visible: true },
    { id: 'equipos', etiqueta: `Equipos (${torneo.equipos.length})`, visible: true },
  ];

  return (
    <section className="flex flex-col gap-3">
      {!torneo.puedeEditar && (
        <div className="aviso" role="status">
          <strong>Vista de solo lectura:</strong> este torneo es organizado por{' '}
          <strong>{torneo.clubOrganizadorNombre}</strong>. Puedes consultar tablas, calendario y llaves de
          clasificación, pero solo el organizador puede editar resultados o equipos.
        </div>
      )}

      <div className="kancha-panel flex flex-col gap-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="mb-1 flex flex-wrap items-center gap-1.5">
              <Link href="/torneos" className="kancha-btn-inline text-xs">
                ← Torneos
              </Link>
              <span className={CLASE_ESTADO[torneo.estado]}>{ETIQUETA_ESTADO_TORNEO[torneo.estado]}</span>
              <span className="kancha-badge">{ETIQUETA_DEPORTE[torneo.deporte].toUpperCase()}</span>
              {!torneo.puedeEditar && <span className="kancha-badge base">SOLO LECTURA</span>}
            </div>
            <h1 className="kancha-titulo-equipo m-0 text-[1.7rem] leading-tight">{torneo.nombre}</h1>
            <p className="suave m-0 mt-1 text-xs">
              {ETIQUETA_MODALIDAD[torneo.modalidad]} · {torneo.equipos.length}/{torneo.cantidadEquipos} equipos
              {torneo.modalidad === 'grupos_eliminatoria' && torneo.numGrupos
                ? ` · ${torneo.numGrupos} grupos (clasifican ${torneo.clasificanPorGrupo}/grupo)`
                : ''}
              {torneo.fechaInicio ? ` · Inicio ${formatearFechaCorta(torneo.fechaInicio)}` : ''}
            </p>
            {torneo.descripcion && <p className="m-0 mt-1.5 text-sm opacity-90">{torneo.descripcion}</p>}
          </div>

          {torneo.puedeEditar && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setModalConfig(true)}
                className="boton boton-secundario boton-chico"
              >
                Configurar
              </button>
              {puedeIniciar && (
                <BotonDeportivo
                  type="button"
                  onClick={iniciar}
                  cargando={iniciando}
                  texto="Iniciar torneo"
                  textoCargando="Generando"
                  className="boton boton-chico"
                />
              )}
              {(torneo.estado === 'borrador' || torneo.estado === 'inscripcion') && (
                <button
                  type="button"
                  onClick={() => setConfirmarEliminar(true)}
                  className="boton boton-secundario boton-chico text-[#ef4444]"
                >
                  Eliminar
                </button>
              )}
            </div>
          )}
        </div>

        <div
          role="tablist"
          aria-label="Vistas del torneo"
          className="flex flex-wrap gap-2 border-t border-[var(--borde)] pt-3"
        >
          {pestanas
            .filter((p) => p.visible)
            .map((p) => (
              <button
                key={p.id}
                type="button"
                role="tab"
                aria-selected={pestana === p.id}
                onClick={() => setPestana(p.id)}
                className={`boton boton-chico ${pestana === p.id ? '' : 'boton-secundario'}`}
              >
                {p.etiqueta}
              </button>
            ))}
        </div>
      </div>

      {pestana === 'resumen' && (
        <div className="flex flex-col gap-3">
          <div className="kancha-panel flex flex-col gap-3">
            <span className="kancha-panel__etiqueta">FASE DE GRUPOS · TABLAS DE POSICIONES</span>
            <TablaTorneo
              clubId={clubId}
              torneo={torneo}
              alActualizar={setTorneo}
              irALlaves={() => setPestana('llaves')}
            />
          </div>
          <div className="kancha-panel flex flex-col gap-3">
            <span className="kancha-panel__etiqueta">RAMA DE CLASIFICACIÓN · LLAVES ELIMINATORIAS</span>
            <BracketTorneo
              torneo={torneo}
              equiposPorId={equiposPorId}
              alEditarPartido={(p) => setPartidoEditando(p)}
            />
          </div>
        </div>
      )}

      {pestana === 'tabla' && (
        <div className="kancha-panel">
          <TablaTorneo
            clubId={clubId}
            torneo={torneo}
            alActualizar={setTorneo}
            irALlaves={() => setPestana('llaves')}
          />
        </div>
      )}

      {pestana === 'llaves' && (
        <div className="kancha-panel">
          <BracketTorneo
            torneo={torneo}
            equiposPorId={equiposPorId}
            alEditarPartido={(p) => setPartidoEditando(p)}
          />
        </div>
      )}

      {pestana === 'fixture' && (
        <div className="kancha-panel">
          <FixtureTorneo
            torneo={torneo}
            equiposPorId={equiposPorId}
            alEditarPartido={(p) => setPartidoEditando(p)}
          />
        </div>
      )}

      {pestana === 'equipos' && (
        <div className="kancha-panel">
          <GestorEquiposTorneo clubId={clubId} torneo={torneo} alActualizar={recargar} />
        </div>
      )}

      <ModalConfigurarTorneo
        abierto={modalConfig}
        clubId={clubId}
        deporteClub={deporteClub}
        torneo={torneo}
        alCerrar={() => setModalConfig(false)}
        alGuardar={(actualizado) => {
          setTorneo(actualizado);
          setModalConfig(false);
        }}
      />

      <ModalResultadoPartido
        clubId={clubId}
        torneoId={torneo.id}
        partido={partidoEditando}
        equiposPorId={equiposPorId}
        alCerrar={() => setPartidoEditando(null)}
        alGuardar={(actualizado) => {
          setTorneo(actualizado);
          setPartidoEditando(null);
        }}
      />

      <ModalConfirmacion
        abierto={confirmarEliminar}
        alCerrar={() => setConfirmarEliminar(false)}
        alConfirmar={confirmarBorrado}
        titulo="Eliminar torneo"
        mensaje={
          <>
            ¿Eliminar el torneo <strong>{torneo.nombre}</strong> y todos sus equipos inscritos?
          </>
        }
        textoConfirmar="Eliminar"
        textoCargando="Eliminando"
        cargando={eliminando}
        variante="peligro"
      />
    </section>
  );
}
